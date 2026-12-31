import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Upload,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  FileJson,
  Lock,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { toMarathiDigits } from '../data/saramrut';
import { MAX_JAPA_BEADS } from '../utils/japaStorage';
import {
  type PersonalBackupPayload,
  type BackupConflictPreview,
  type ConflictStrategy,
  type PreRestoreSnapshotRecord,
  MAX_BACKUP_FILE_BYTES,
  buildBackupFilename,
  buildPreRestoreRecoveryFilename,
  clearLastPreRestoreSnapshot,
  exportPersonalBackup,
  getLastPreRestoreSnapshot,
  inspectBackupConflicts,
  isBackupStorageAvailable,
  parseAndValidateBackupJson,
  preparePreRestoreRecoverySnapshot,
  restorePersonalBackup,
} from '../utils/personalBackup';

function triggerJsonDownload(filename: string, jsonText: string): void {
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const MAX_MB = Math.round(MAX_BACKUP_FILE_BYTES / (1024 * 1024));

export const PersonalBackupCard: React.FC = () => {
  const { language } = useLanguage();
  const isMr = language === 'mr';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importRequestSeqRef = useRef(0);

  const [storageAvailable, setStorageAvailable] = useState<boolean>(() =>
    isBackupStorageAvailable()
  );
  const [processingState, setProcessingState] = useState<'idle' | 'reading' | 'restoring'>('idle');
  const [statusMsg, setStatusMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
    preRestoreJson?: string | null;
  } | null>(() => {
    const recovered = getLastPreRestoreSnapshot();
    if (!recovered) return null;
    return {
      type: 'err',
      text: isMr
        ? 'मागील रिस्टोर प्रयत्नाचा प्री-रिस्टोर सेफ्टी स्नॅपशॉट उपलब्ध आहे. आवश्यक असल्यास खालील बटणावरून तो जतन करून ठेवा.'
        : 'A pre-restore safety snapshot from an earlier restore attempt is available below. Download and verify it if needed.',
      preRestoreJson: recovered.json,
    };
  });
  const [pendingRestore, setPendingRestore] = useState<{
    fileName: string;
    payload: PersonalBackupPayload;
    preview: BackupConflictPreview;
  } | null>(null);
  const [conflictStrategy, setConflictStrategy] = useState<ConflictStrategy>('preserve');
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);
  const [recoveryPrep, setRecoveryPrep] = useState<{
    required: boolean;
    snapshot: PreRestoreSnapshotRecord | null;
    fingerprint: string;
    error: boolean;
  } | null>(null);
  const [recoveryDownloadInitiated, setRecoveryDownloadInitiated] = useState(false);
  const [recoveryDownloadFailed, setRecoveryDownloadFailed] = useState(false);
  const [recoverySavedConfirmed, setRecoverySavedConfirmed] = useState(false);

  useEffect(() => {
    setStorageAvailable(isBackupStorageAvailable());
  }, []);

  const refreshRecoveryForPreview = (
    payload: PersonalBackupPayload,
    latestPreview: BackupConflictPreview
  ) => {
    if (!latestPreview.storageAvailable) {
      setRecoveryPrep({
        required: latestPreview.hasExistingRecords,
        snapshot: null,
        fingerprint: '',
        error: true,
      });
      return;
    }
    const prep = preparePreRestoreRecoverySnapshot(payload);
    if (!prep.ok) {
      setRecoveryPrep({
        required: true,
        snapshot: null,
        fingerprint: latestPreview.recoveryFingerprint,
        error: true,
      });
      setStatusMsg({
        type: 'err',
        text: isMr
          ? 'सध्याच्या डेटाचा वैध प्री-रिस्टोर रिकव्हरी स्नॅपशॉट तयार करता न आल्यामुळे रिस्टोर बंद केले आहे. जुना डेटा सुरक्षित आहे.'
          : 'Could not generate a valid pre-restore recovery snapshot, so restoration is blocked. Your existing records remain untouched.',
      });
      return;
    }
    setRecoveryPrep({
      required: prep.required,
      snapshot: prep.snapshot,
      fingerprint: prep.fingerprint,
      error: false,
    });
  };

  useEffect(() => {
    if (!pendingRestore || typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return;
    }
    const handleStorageChange = () => {
      const latestPreview = inspectBackupConflicts(pendingRestore.payload);
      setStorageAvailable(latestPreview.storageAvailable);
      const changed =
        !latestPreview.storageAvailable ||
        latestPreview.recoveryFingerprint !== recoveryPrep?.fingerprint ||
        latestPreview.conflictFingerprint !== pendingRestore.preview.conflictFingerprint;
      if (!changed) return;

      setPendingRestore(prev => (prev ? { ...prev, preview: latestPreview } : null));
      setRecoveryDownloadInitiated(false);
      setRecoveryDownloadFailed(false);
      setRecoverySavedConfirmed(false);
      setReplaceConfirmed(false);
      refreshRecoveryForPreview(pendingRestore.payload, latestPreview);
      if (latestPreview.storageAvailable) {
        setStatusMsg({
          type: 'err',
          text: isMr
            ? 'डिव्हाइसवरील डेटा बदलल्यामुळे आधीची रिकव्हरी पुष्टी रद्द केली आहे व नवीन रिकव्हरी स्नॅपशॉट तयार केला आहे. कृपया नवीन फाईल डाऊनलोड करून पुन्हा खात्री करा.'
            : 'Device records changed after your recovery snapshot was created, so your previous confirmation was cleared and a new recovery snapshot was generated. Please download and confirm the updated file.',
        });
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [pendingRestore, recoveryPrep?.fingerprint, isMr]);

  const formatNum = (n: number) => (isMr ? toMarathiDigits(n) : String(n));
  const isBusy = processingState !== 'idle';

  const handleExport = () => {
    if (isBusy) return;
    importRequestSeqRef.current += 1;
    setStatusMsg(null);

    const availableNow = isBackupStorageAvailable();
    setStorageAvailable(availableNow);
    if (!availableNow) {
      setStatusMsg({
        type: 'err',
        text: isMr
          ? 'डिव्हाइस स्टोरेज उपलब्ध नसल्यामुळे बॅकअप तयार करता आला नाही.'
          : 'Device storage is unavailable in this session, so a backup cannot be exported.',
      });
      return;
    }

    const res = exportPersonalBackup();
    if (!res.ok) {
      if (res.errorType === 'empty') {
        setStatusMsg({
          type: 'err',
          text: isMr
            ? 'निर्यात करण्यासाठी डिव्हाइसवर अद्याप कोणतीही जप, सारामृत, दुर्गा/मल्हारी ग्रंथ किंवा दिनविशेष नोंद सेव्ह नाही.'
            : 'No saved Japa, Saramrut, Durga/Malhari Granth, reader preferences, or calendar notes were found on this device yet.',
        });
      } else if (res.errorType === 'validation') {
        setStatusMsg({
          type: 'err',
          text:
            res.validationCode === 'file_too_large'
              ? isMr
                ? `संपूर्ण वैयक्तिक डेटा ${formatNum(MAX_MB)} MB मर्यादेपेक्षा मोठा आहे. कोणताही डेटा न गाळता सुसंगत बॅकअप तयार करता आला नाही.`
                : `Your complete personal records exceed the ${MAX_MB} MB compatible backup limit, so no partial backup was created.`
              : isMr
              ? 'बॅकअप डेटा सुसंगतता तपासणीत अडचण आली. कोणताही अपूर्ण बॅकअप तयार केला गेला नाही.'
              : 'Could not generate a complete compatible backup because stored data failed validation checks.',
        });
      } else {
        setStatusMsg({
          type: 'err',
          text: isMr
            ? 'डिव्हाइस स्टोरेज वाचता न आल्यामुळे बॅकअप तयार करता आला नाही.'
            : 'Could not read device storage to export backup.',
        });
      }
      return;
    }

    try {
      triggerJsonDownload(buildBackupFilename(), res.json);
      setStatusMsg({
        type: 'ok',
        text: isMr
          ? `बॅकअप फाईल डाऊनलोड सुरू झाले (${formatNum(res.counts.notesCount)} नोंदी, ${formatNum(res.counts.totalMalas)} माळा, ${formatNum(res.counts.saramrutCompletedCount)}/${formatNum(21)} सारामृत अध्याय, ${formatNum(res.counts.granthCompletedCount ?? 0)} दुर्गा/मल्हारी ग्रंथ विभाग). कृपया डिव्हाइसवर JSON फाईल सेव्ह झाल्याची खात्री करा.`
          : `Backup download started (${res.counts.notesCount} notes, ${res.counts.totalMalas} Malas, ${res.counts.saramrutCompletedCount}/21 Saramrut Adhyays, ${res.counts.granthCompletedCount ?? 0} Durga/Malhari Granth sections). Please verify the saved JSON file on your device.`,
      });
    } catch {
      setStatusMsg({
        type: 'err',
        text: isMr
          ? 'या ब्राऊझरमध्ये बॅकअप फाईल डाऊनलोड सुरू करताना अडचण आली.'
          : 'Could not start the backup file download in this browser.',
      });
    }
  };

  const handlePickImportFile = () => {
    if (isBusy) return;
    const availableNow = isBackupStorageAvailable();
    setStorageAvailable(availableNow);
    if (!availableNow) {
      setStatusMsg({
        type: 'err',
        text: isMr
          ? 'डिव्हाइस स्टोरेज उपलब्ध नसल्यामुळे रिस्टोर प्रक्रिया बंद ठेवली आहे.'
          : 'Device storage is unavailable in this session, so backup restoration is disabled.',
      });
      return;
    }
    setStatusMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleImportFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const requestId = ++importRequestSeqRef.current;
    setProcessingState('reading');
    setStatusMsg(null);
    setPendingRestore(null);
    setConflictStrategy('preserve');
    setReplaceConfirmed(false);
    setRecoveryPrep(null);
    setRecoveryDownloadInitiated(false);
    setRecoveryDownloadFailed(false);
    setRecoverySavedConfirmed(false);

    if (file.size <= 0) {
      setProcessingState('idle');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setStatusMsg({
        type: 'err',
        text: isMr ? 'निवडलेली बॅकअप फाईल रिकामी आहे.' : 'Selected backup file is empty.',
      });
      return;
    }
    if (file.size > MAX_BACKUP_FILE_BYTES) {
      setProcessingState('idle');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setStatusMsg({
        type: 'err',
        text: isMr
          ? `ही फाईल खूप मोठी आहे (कमाल मर्यादा ${formatNum(MAX_MB)} MB). केवळ स्वामी दरबार वैयक्तिक JSON बॅकअप निवडा.`
          : `File is too large (max ${MAX_MB} MB). Please choose a valid personal JSON backup.`,
      });
      return;
    }

    try {
      const text = await file.text();
      if (importRequestSeqRef.current !== requestId) {
        return;
      }

      const parsed = parseAndValidateBackupJson(text, file.size);
      if (!parsed.ok) {
        const msg =
          parsed.code === 'unsupported_version'
            ? isMr
              ? 'या बॅकअप फाईलची आवृत्ती या अ‍ॅपशी सुसंगत नाही.'
              : 'This backup version is not supported by this app release.'
            : parsed.code === 'file_too_large'
            ? isMr
              ? `ही फाईल ${formatNum(MAX_MB)} MB मर्यादेपेक्षा मोठी आहे.`
              : `This file exceeds the ${MAX_MB} MB size limit.`
            : isMr
            ? 'अवैध किंवा खराब झालेली बॅकअप फाईल. कोणताही डेटा बदलला गेला नाही.'
            : 'Invalid or corrupted backup file. Existing data was not changed.';
        setStatusMsg({ type: 'err', text: msg });
        return;
      }

      const preview = inspectBackupConflicts(parsed.payload);
      setStorageAvailable(preview.storageAvailable);
      setPendingRestore({
        fileName: file.name,
        payload: parsed.payload,
        preview,
      });
      if (!preview.storageAvailable) {
        setRecoveryPrep({
          required: false,
          snapshot: null,
          fingerprint: '',
          error: true,
        });
        setStatusMsg({
          type: 'err',
          text: isMr
            ? 'डिव्हाइस स्टोरेज उपलब्ध नसल्यामुळे सध्या रिस्टोर करता येत नाही.'
            : 'Device storage is unavailable, so restore cannot be applied right now.',
        });
      } else {
        refreshRecoveryForPreview(parsed.payload, preview);
      }
    } catch {
      if (importRequestSeqRef.current !== requestId) {
        return;
      }
      setStatusMsg({
        type: 'err',
        text: isMr
          ? 'बॅकअप फाईल वाचता आली नाही. कोणताही डेटा बदलला गेला नाही.'
          : 'Could not read the selected file. Existing data was not changed.',
      });
    } finally {
      if (importRequestSeqRef.current === requestId) {
        setProcessingState('idle');
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const previewStorageOk = pendingRestore ? pendingRestore.preview.storageAvailable : storageAvailable;
  const hasConflicts = (pendingRestore?.preview.conflicts.totalConflictsCount ?? 0) > 0;
  const activeStrategy: ConflictStrategy = hasConflicts ? conflictStrategy : 'preserve';
  const requiresRecoveryBackup = Boolean(
    pendingRestore &&
      pendingRestore.preview.hasExistingRecords &&
      (activeStrategy === 'replace'
        ? pendingRestore.preview.recoveryRequiredForReplace
        : pendingRestore.preview.recoveryRequiredForPreserve)
  );
  const needsExplicitReplaceAck =
    hasConflicts && conflictStrategy === 'replace' && !replaceConfirmed;
  const recoveryGateBlocked =
    requiresRecoveryBackup &&
    (!recoveryPrep ||
      recoveryPrep.error ||
      !recoveryPrep.snapshot ||
      !recoveryDownloadInitiated ||
      recoveryDownloadFailed ||
      !recoverySavedConfirmed);

  const handleDownloadRecoveryBackup = () => {
    if (!pendingRestore || isBusy) return;
    const latestPreview = inspectBackupConflicts(pendingRestore.payload);
    setStorageAvailable(latestPreview.storageAvailable);
    if (!latestPreview.storageAvailable) {
      setPendingRestore({ ...pendingRestore, preview: latestPreview });
      setRecoveryDownloadInitiated(false);
      setRecoveryDownloadFailed(true);
      setRecoverySavedConfirmed(false);
      setRecoveryPrep({
        required: true,
        snapshot: null,
        fingerprint: '',
        error: true,
      });
      setStatusMsg({
        type: 'err',
        text: isMr
          ? 'डिव्हाइस स्टोरेज उपलब्ध नसल्यामुळे रिकव्हरी स्नॅपशॉट डाऊनलोड करता आला नाही. रिस्टोर बंद केले आहे.'
          : 'Device storage is unavailable, so the recovery snapshot could not be generated. Restoration is disabled.',
      });
      return;
    }

    if (
      !recoveryPrep ||
      recoveryPrep.error ||
      !recoveryPrep.snapshot ||
      latestPreview.recoveryFingerprint !== recoveryPrep.fingerprint
    ) {
      setPendingRestore({ ...pendingRestore, preview: latestPreview });
      setRecoveryDownloadInitiated(false);
      setRecoveryDownloadFailed(false);
      setRecoverySavedConfirmed(false);
      refreshRecoveryForPreview(pendingRestore.payload, latestPreview);
      if (latestPreview.recoveryFingerprint !== recoveryPrep?.fingerprint) {
        setStatusMsg({
          type: 'err',
          text: isMr
            ? 'डिव्हाइसवरील डेटा बदलल्यामुळे नवीन रिकव्हरी स्नॅपशॉट तयार केला आहे. कृपया पुन्हा डाऊनलोड करून खात्री करा.'
            : 'Device records changed, so a refreshed recovery snapshot was generated. Please download and confirm the updated snapshot.',
        });
      }
      return;
    }

    try {
      triggerJsonDownload(buildPreRestoreRecoveryFilename(), recoveryPrep.snapshot.json);
      // Do NOT mark as saved or clear in-memory recovery snapshot upon download initiation
      setRecoveryDownloadInitiated(true);
      setRecoveryDownloadFailed(false);
      setRecoverySavedConfirmed(false);
      setStatusMsg(null);
    } catch {
      setRecoveryDownloadInitiated(false);
      setRecoveryDownloadFailed(true);
      setRecoverySavedConfirmed(false);
      setStatusMsg({
        type: 'err',
        text: isMr
          ? 'या ब्राऊझरमध्ये रिकव्हरी JSON डाऊनलोड सुरू करता आले नाही, त्यामुळे रिस्टोर प्रक्रिया बंद ठेवली आहे.'
          : 'Could not start the pre-restore recovery download in this browser, so restoration cannot proceed.',
      });
    }
  };

  const handleApplyRestore = () => {
    if (!pendingRestore || isBusy) return;

    const availableNow = isBackupStorageAvailable();
    setStorageAvailable(availableNow);
    if (!availableNow || !pendingRestore.preview.storageAvailable) {
      setStatusMsg({
        type: 'err',
        text: isMr
          ? 'डिव्हाइस स्टोरेज उपलब्ध नसल्यामुळे रिस्टोर प्रक्रिया थांबवली आहे.'
          : 'Device storage is unavailable in this session, so restoration cannot proceed.',
      });
      return;
    }

    if (recoveryGateBlocked) {
      setStatusMsg({
        type: 'err',
        text: isMr
          ? 'पुढे जाण्यापूर्वी कृपया सध्याच्या डेटाचा रिकव्हरी बॅकअप डाऊनलोड करून सेव्ह झाल्याची खात्री करा.'
          : 'Please download the pre-restore recovery JSON and confirm it is saved before restoring.',
      });
      return;
    }

    setProcessingState('restoring');
    try {
      const effectiveStrategy: ConflictStrategy =
        hasConflicts && conflictStrategy === 'replace' && replaceConfirmed ? 'replace' : 'preserve';

      const result = restorePersonalBackup(pendingRestore.payload, {
        conflictStrategy: effectiveStrategy,
        expectedPreview: pendingRestore.preview,
        recoveryConfirmed: requiresRecoveryBackup ? recoverySavedConfirmed : false,
        expectedRecoveryFingerprint:
          recoveryPrep && !recoveryPrep.error
            ? recoveryPrep.fingerprint
            : pendingRestore.preview.recoveryFingerprint,
      });

      if (result.ok) {
        clearLastPreRestoreSnapshot();
        setPendingRestore(null);
        setReplaceConfirmed(false);
        setConflictStrategy('preserve');
        setRecoveryPrep(null);
        setRecoveryDownloadInitiated(false);
        setRecoveryDownloadFailed(false);
        setRecoverySavedConfirmed(false);
        setStatusMsg({
          type: 'ok',
          text: isMr
            ? `डेटा रिस्टोर पूर्ण झाले (${formatNum(result.addedNotesCount)} नवीन नोंदी, ${formatNum(result.preservedCount)} जुने रेकॉर्ड सुरक्षित, ${formatNum(result.overwrittenCount)} बदलले).`
            : `Data restored cleanly (${result.addedNotesCount} new notes added, ${result.preservedCount} existing records preserved, ${result.overwrittenCount} replaced).`,
        });
        return;
      }

      if (
        (result.errorType === 'conflict_changed' ||
          result.errorType === 'recovery_stale' ||
          result.errorType === 'recovery_required') &&
        result.latestPreview
      ) {
        setPendingRestore({
          ...pendingRestore,
          preview: result.latestPreview,
        });
        setConflictStrategy('preserve');
        setReplaceConfirmed(false);
        setRecoveryDownloadInitiated(false);
        setRecoveryDownloadFailed(false);
        setRecoverySavedConfirmed(false);
        refreshRecoveryForPreview(pendingRestore.payload, result.latestPreview);
        setStatusMsg({
          type: 'err',
          text:
            result.errorType === 'recovery_required'
              ? isMr
                ? 'सध्याचे रेकॉर्ड बदलण्यापूर्वी रिकव्हरी बॅकअप डाऊनलोड करून सेव्ह झाल्याची खात्री करणे आवश्यक आहे.'
                : 'You must download and confirm your pre-restore recovery JSON before existing records can be modified.'
              : isMr
              ? 'डिव्हाइसवरील डेटा बदलल्यामुळे आधीची खात्री रद्द केली आहे आणि नवीन रिकव्हरी स्नॅपशॉट तयार केला आहे. कृपया अद्ययावत माहिती पाहून पुन्हा खात्री करा.'
              : 'Device records changed after your recovery snapshot was created. Your previous confirmation was invalidated and a refreshed recovery snapshot was generated — please download and confirm again.',
        });
        return;
      }

      if (result.errorType === 'snapshot_failed') {
        setRecoveryDownloadInitiated(false);
        setRecoverySavedConfirmed(false);
        setRecoveryPrep({
          required: true,
          snapshot: null,
          fingerprint: pendingRestore.preview.recoveryFingerprint,
          error: true,
        });
        setStatusMsg({
          type: 'err',
          text: isMr
            ? 'रिस्टोरपूर्वीचा सुरक्षितता स्नॅपशॉट तयार/तपासता न आल्यामुळे रिस्टोर रद्द केले. तुमचा कोणताही जुना डेटा बदलला गेलेला नाही.'
            : 'Restore aborted before any change because the mandatory pre-restore safety snapshot could not be verified. Your existing records remain untouched.',
        });
        return;
      }

      if (result.errorType === 'unavailable' && result.rolledBack) {
        setStorageAvailable(false);
        setStatusMsg({
          type: 'err',
          text: isMr
            ? 'डिव्हाइस स्टोरेज उपलब्ध नसल्यामुळे रिस्टोर रद्द केले. कोणताही बदल केला गेला नाही.'
            : 'Restore cancelled because device storage is unavailable. No records were changed.',
          preRestoreJson: result.preRestoreJson,
        });
        return;
      }

      const errText = result.rolledBack
        ? isMr
          ? result.errorType === 'quota'
            ? 'स्टोरेज भरल्यामुळे रिस्टोर पूर्ण होऊ शकले नाही. आधीचे सर्व रेकॉर्ड पूर्ववत केले आहेत.'
            : 'स्टोरेज त्रुटीमुळे रिस्टोर रद्द केले. आधीचे सर्व रेकॉर्ड पूर्ववत केले आहेत.'
          : result.errorType === 'quota'
          ? 'Browser storage is full, so restore was cancelled. Your previous records were rolled back to their original values.'
          : 'Restore failed due to a storage error. Your previous records were rolled back to their original values.'
        : isMr
        ? `स्टोरेज त्रुटीमुळे रिस्टोर व स्वयंचलित रोलबॅक दोन्ही अपूर्ण राहिले (${formatNum(result.rollbackFailedKeys.length)} कीज पूर्ववत झाल्या नाहीत). रिकव्हरीची हमी ब्राऊझर स्टोरेजवर अवलंबून आहे — कृपया खालील प्री-रिस्टोर फाईल तात्काळ जतन करा आणि गरज पडल्यास "बॅकअप रिस्टोर करा" मधून ती फाईल पुन्हा वापरा.`
        : `Browser storage failed mid-write and automatic rollback could not restore ${result.rollbackFailedKeys.length} key(s). Recovery cannot be guaranteed while browser storage is failing — please save the pre-restore safety snapshot below immediately, and re-import it using "Import Backup" if needed.`;

      setStatusMsg({
        type: 'err',
        text: errText,
        preRestoreJson: result.preRestoreJson,
      });
    } finally {
      setProcessingState('idle');
    }
  };

  return (
    <section className="rounded-2xl bg-white border border-orange-200/80 p-4 shadow-2xs space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-black text-orange-950 flex items-center gap-1.5">
            <FileJson className="w-4 h-4 text-orange-600 shrink-0" />
            <span>{isMr ? 'वैयक्तिक डेटा बॅकअप व रिस्टोर' : 'Personal Data Backup & Restore'}</span>
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
            {isMr
              ? 'तुमचा १०८ जपमाळ प्रवास, सारामृत व दुर्गा/मल्हारी सप्तशती ग्रंथ पारायण प्रगती, वाचक सेटिंग्ज आणि वैयक्तिक नोंदी डिव्हाइसवर JSON फाईल म्हणून जतन किंवा रिस्टोर करा.'
              : 'Export or restore your 108 Japa count, Saramrut & Durga/Malhari Saptashati Granth progress, reader preferences, and personal notes locally as JSON.'}
          </p>
        </div>
      </div>

      <p className="text-[11px] font-semibold text-amber-900 bg-amber-50/90 border border-amber-200/80 rounded-xl px-3 py-2 flex items-start gap-2 leading-snug">
        <Lock className="w-3.5 h-3.5 text-orange-700 shrink-0 mt-0.5" />
        <span>
          {isMr
            ? 'या फाईलमध्ये तुमच्या वैयक्तिक धार्मिक नोंदी असतात — ती फाईल खाजगी व सुरक्षित ठेवा. कोणतीही माहिती सर्व्हरवर पाठवली जात नाही व ऑडिओ/व्हिडिओ वॉल्ट किंवा सूचना सेटिंग्ज यात समाविष्ट नाहीत.'
            : 'Exported backup files contain your personal notes and progress — keep them private. Nothing is sent to a server, and media blobs, API caches, and notification settings are excluded.'}
        </span>
      </p>

      {!storageAvailable && (
        <p
          role="alert"
          className="text-[11px] font-bold text-red-900 bg-red-50 border border-red-200 rounded-xl px-3 py-2 flex items-start gap-2 leading-snug"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
          <span>
            {isMr
              ? 'या ब्राऊझर सेशनमध्ये लोकल स्टोरेज उपलब्ध नाही, त्यामुळे बॅकअप रिस्टोर बंद ठेवले आहे.'
              : 'Local device storage is unavailable in this session, so backup restoration is disabled.'}
          </span>
        </p>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportFileSelected}
        className="hidden"
      />

      <div className="grid grid-cols-1 xs:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleExport}
          disabled={isBusy || !storageAvailable}
          className="min-h-[44px] px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition active:scale-[0.99] whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span className="truncate">{isMr ? 'बॅकअप डाऊनलोड' : 'Export Backup'}</span>
        </button>

        <button
          type="button"
          onClick={handlePickImportFile}
          disabled={isBusy || !storageAvailable}
          className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-orange-950 border border-orange-300 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition active:scale-[0.99] whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Upload className="w-4 h-4 text-orange-700 shrink-0" />
          <span className="truncate">
            {processingState === 'reading'
              ? isMr
                ? 'फाईल तपासत आहे...'
                : 'Reading file...'
              : isMr
              ? 'बॅकअप रिस्टोर करा'
              : 'Import Backup'}
          </span>
        </button>
      </div>

      {/* Preview & Conflict Confirmation Drawer */}
      {pendingRestore && (
        <div className="rounded-xl bg-amber-50/75 border border-orange-300 p-3 space-y-2.5 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-black text-orange-950 truncate">
                {isMr ? 'रिस्टोर पूर्वावलोकन:' : 'Backup Preview:'} {pendingRestore.fileName}
              </p>
              <p className="text-[11px] text-slate-600 tabular-nums">
                {isMr ? 'बॅकअप तारीख:' : 'Exported:'}{' '}
                {new Date(pendingRestore.preview.exportedAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold text-slate-800 tabular-nums">
            <div className="bg-white rounded-lg px-2.5 py-1.5 border border-orange-200/70">
              {isMr ? 'माळा / जप:' : 'Japa:'} {formatNum(pendingRestore.preview.incoming.totalMalas)}{' '}
              · {formatNum(pendingRestore.preview.incoming.japaCount)}/{formatNum(MAX_JAPA_BEADS)}
            </div>
            <div className="bg-white rounded-lg px-2.5 py-1.5 border border-orange-200/70">
              {isMr ? 'सारामृत:' : 'Saramrut:'}{' '}
              {formatNum(pendingRestore.preview.incoming.saramrutCompletedCount)}/
              {formatNum(21)}
            </div>
            <div className="bg-white rounded-lg px-2.5 py-1.5 border border-orange-200/70">
              {isMr ? 'वैयक्तिक नोंदी:' : 'Notes:'}{' '}
              {formatNum(pendingRestore.preview.incoming.notesCount)}
            </div>
            <div className="bg-white rounded-lg px-2.5 py-1.5 border border-orange-200/70">
              {isMr ? 'नवीन नोंदी:' : 'New notes:'}{' '}
              {formatNum(pendingRestore.preview.additions.newNoteDatesCount)}
            </div>
            {(pendingRestore.preview.incoming.granthCompletedCount ?? 0) > 0 && (
              <div className="bg-white rounded-lg px-2.5 py-1.5 border border-orange-200/70 col-span-2">
                {isMr ? 'दुर्गा व मल्हारी ग्रंथ पूर्ण विभाग:' : 'Durga & Malhari Granth sections:'}{' '}
                {formatNum(pendingRestore.preview.incoming.granthCompletedCount ?? 0)}
              </div>
            )}
          </div>

          {!previewStorageOk ? (
            <p className="text-[11px] font-bold text-red-800 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
              <span>
                {isMr
                  ? 'डिव्हाइस स्टोरेज उपलब्ध नसल्यामुळे रिस्टोर प्रक्रिया अक्षम केली आहे.'
                  : 'Device storage is unavailable, so restoration is disabled.'}
              </span>
            </p>
          ) : hasConflicts ? (
            <div className="rounded-lg bg-orange-100/75 border border-orange-300 p-2.5 space-y-2">
              <p className="font-bold text-orange-950 flex items-start gap-1.5 text-[11px] leading-snug">
                <AlertTriangle className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                <span>
                  {isMr
                    ? `सध्याच्या डिव्हाइसवरील डेटाशी ${formatNum(pendingRestore.preview.conflicts.totalConflictsCount)} फरक आढळले. डीफॉल्टनुसार तुमचा सध्याचा डेटा सुरक्षित राहील.`
                    : `${pendingRestore.preview.conflicts.totalConflictsCount} conflict(s) found with existing device records. Your existing progress is preserved by default.`}
                </span>
              </p>

              {pendingRestore.preview.conflicts.parayanSessionMismatch && (
                <p className="text-[11px] font-semibold text-orange-900 bg-white/80 rounded-lg px-2.5 py-1.5 border border-orange-200">
                  {isMr
                    ? 'डिव्हाइसवरील पारायण प्रकार (दिवस) आणि बॅकअपमधील पारायण प्रकार वेगळे आहेत — डीफॉल्ट पर्यायात दोन्ही सत्रे एकत्र मिसळली जाणार नाहीत.'
                    : 'Your device and backup have different Saramrut Parayan modes — by default, unrelated Parayan sessions will not be merged.'}
                </p>
              )}

              <div className="space-y-1.5 text-[11px] font-semibold text-slate-800">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="backup-conflict-mode"
                    checked={conflictStrategy === 'preserve'}
                    onChange={() => {
                      setConflictStrategy('preserve');
                      setReplaceConfirmed(false);
                    }}
                  />
                  <span>
                    {isMr
                      ? 'सध्याचा डेटा सुरक्षित ठेवा (फक्त नवीन नोंदी/सुसंगत प्रगती जोडा)'
                      : 'Preserve existing records (add new notes/compatible progress only)'}
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="backup-conflict-mode"
                    checked={conflictStrategy === 'replace'}
                    onChange={() => setConflictStrategy('replace')}
                  />
                  <span>
                    {isMr
                      ? 'बॅकअपमधील माहितीने बदल करा'
                      : 'Replace conflicting records with backup values'}
                  </span>
                </label>

                {conflictStrategy === 'replace' && (
                  <label className="flex items-start gap-2 pl-5 text-red-900 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={replaceConfirmed}
                      onChange={e => setReplaceConfirmed(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      {isMr
                        ? 'होय, मला याची खात्री आहे की सध्याचे बदलणारे रेकॉर्ड बॅकअपनुसार बदलले जातील.'
                        : 'I confirm replacing conflicting existing progress and notes on this device.'}
                    </span>
                  </label>
                )}
              </div>
            </div>
          ) : (
            <p className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                {isMr
                  ? 'सध्याच्या डेटाशी कोणताही विरोध आढळला नाही — रिस्टोर करण्यासाठी सज्ज.'
                  : 'No conflicts detected with existing records — ready to restore.'}
              </span>
            </p>
          )}

          {previewStorageOk && requiresRecoveryBackup && (
            <div className="rounded-lg bg-white border border-orange-300 p-2.5 space-y-2">
              <p className="font-bold text-orange-950 flex items-start gap-1.5 text-[11px] leading-snug">
                <ShieldCheck className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                <span>
                  {isMr
                    ? 'सुरक्षेसाठी प्री-रिस्टोर रिकव्हरी बॅकअप आवश्यक'
                    : 'Pre-Restore Recovery Backup Required'}
                </span>
              </p>
              <p className="text-[11px] text-slate-700 leading-snug">
                {isMr
                  ? 'या डिव्हाइसवर आधीपासून वैयक्तिक डेटा सेव्ह आहे. रिस्टोर करताना स्टोरेज त्रुटी आल्यास किंवा तुम्हाला बदल मागे घ्यायचे असल्यास, आधी सध्याच्या डेटाची JSON रिकव्हरी फाईल डाऊनलोड करणे आवश्यक आहे. गरज पडल्यास "बॅकअप रिस्टोर करा" मधून ती फाईल निवडून तुम्ही जुना डेटा पुन्हा परत मिळवू शकता.'
                  : 'Existing personal records on this device will be affected. Downloading a recovery JSON backup before restoring ensures you can re-import your exact current progress using "Import Backup" if a browser write fails or you want to undo changes.'}
              </p>

              {recoveryPrep?.error ? (
                <p className="text-[11px] font-bold text-red-800 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                  <span>
                    {isMr
                      ? 'सध्याच्या डेटाचा वैध रिकव्हरी स्नॅपशॉट तयार करता आला नाही, त्यामुळे रिस्टोर बंद ठेवले आहे.'
                      : 'A valid recovery snapshot could not be generated for your current data, so restoration is blocked.'}
                  </span>
                </p>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleDownloadRecoveryBackup}
                    disabled={isBusy || !recoveryPrep?.snapshot}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {recoveryDownloadInitiated
                        ? isMr
                          ? 'रिकव्हरी JSON पुन्हा डाऊनलोड करा'
                          : 'Download Recovery JSON Again'
                        : isMr
                        ? 'सध्याचा डेटा डाऊनलोड करा (रिकव्हरी JSON)'
                        : 'Download Current Records (Recovery JSON)'}
                    </span>
                  </button>

                  {recoveryDownloadInitiated && !recoveryDownloadFailed && (
                    <div className="space-y-1.5 pt-0.5">
                      <p className="text-[11px] text-amber-900 font-semibold leading-snug">
                        {isMr
                          ? 'ब्राऊझर डाऊनलोड सुरू झाले आहे — पण फाईल पूर्णपणे सेव्ह झाल्याची स्वतंत्र खात्री अ‍ॅप करू शकत नाही. कृपया डिव्हाइसवर फाईल सेव्ह झाल्याचे तपासा.'
                          : 'Download started — this app cannot independently verify browser download completion. Please check that the recovery JSON file is saved on your device.'}
                      </p>
                      <label className="flex items-start gap-2 text-[11px] font-bold text-orange-950 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={recoverySavedConfirmed}
                          onChange={e => setRecoverySavedConfirmed(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>
                          {isMr
                            ? 'होय, मी प्री-रिस्टोर रिकव्हरी JSON फाईल डिव्हाइसवर सुरक्षित सेव्ह झाल्याची खात्री केली आहे.'
                            : 'I confirm that the pre-restore recovery JSON file has been saved on my device.'}
                        </span>
                      </label>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApplyRestore}
              disabled={isBusy || !previewStorageOk || needsExplicitReplaceAck || recoveryGateBlocked}
              className="flex-1 min-h-[42px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {processingState === 'restoring'
                ? isMr
                  ? 'रिस्टोर होत आहे...'
                  : 'Restoring...'
                : isMr
                ? 'रिस्टोर पूर्ण करा'
                : 'Confirm Restore'}
            </button>
            <button
              type="button"
              onClick={() => {
                importRequestSeqRef.current += 1;
                setPendingRestore(null);
                setConflictStrategy('preserve');
                setReplaceConfirmed(false);
                setRecoveryPrep(null);
                setRecoveryDownloadInitiated(false);
                setRecoveryDownloadFailed(false);
                setRecoverySavedConfirmed(false);
              }}
              disabled={isBusy}
              className="min-h-[42px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer disabled:opacity-50"
            >
              {isMr ? 'रद्द करा' : 'Cancel'}
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div
          role={statusMsg.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl px-3 py-2 text-xs font-bold space-y-2 border ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-start gap-2">
            {statusMsg.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
            )}
            <span>{statusMsg.text}</span>
          </div>
          {statusMsg.preRestoreJson && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  try {
                    triggerJsonDownload(buildPreRestoreRecoveryFilename(), statusMsg.preRestoreJson!);
                    setStatusMsg({
                      type: 'ok',
                      text: isMr
                        ? 'प्री-रिस्टोर सेफ्टी स्नॅपशॉट डाऊनलोड सुरू झाले. ब्राऊझर डाऊनलोड पूर्ण झाल्याची स्वतंत्र खात्री अ‍ॅप करू शकत नाही — कृपया फाईल तपासल्यानंतर गरज असल्यास "बॅकअप रिस्टोर करा" मधून ती पुन्हा निवडा.'
                        : 'Pre-restore safety snapshot download started. This app cannot independently verify download completion — please check the saved file and re-import it via "Import Backup" if needed.',
                      preRestoreJson: statusMsg.preRestoreJson,
                    });
                  } catch {
                    setStatusMsg({
                      type: 'err',
                      text: isMr
                        ? 'प्री-रिस्टोर स्नॅपशॉट डाऊनलोड सुरू करताना अडचण आली.'
                        : 'Could not start the pre-restore snapshot download in this browser.',
                      preRestoreJson: statusMsg.preRestoreJson,
                    });
                  }
                }}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold cursor-pointer"
              >
                {isMr ? 'जुना डेटा (Safety Snapshot) डाऊनलोड करा' : 'Download Pre-Restore Safety Snapshot'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
