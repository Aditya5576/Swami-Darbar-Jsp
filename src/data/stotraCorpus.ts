import { StotraContent } from './stotraIndex';
import { SHORT_STOTRAS } from './stotras/shortStotras';
import { RAM_RAKSHA_AND_VENKATESH_MARATHI } from './stotras/ramRakshaAndVenkateshMarathi';
import { VISHNU_SAHASRANAM_CONTENT } from './stotras/vishnuSahasranam';
import { ADDITIONAL_STOTRAS } from './stotras/additionalStotras';
import { DARBAR_STOTRAS } from './stotras/darbarStotras';

export const STOTRA_CORPUS: Record<string, StotraContent> = {
  ...SHORT_STOTRAS,
  ...RAM_RAKSHA_AND_VENKATESH_MARATHI,
  ...ADDITIONAL_STOTRAS,
  ...DARBAR_STOTRAS,
  'vishnu-sahasranam-stotra': VISHNU_SAHASRANAM_CONTENT,
};

export function getStotraContent(id: string): StotraContent | null {
  return STOTRA_CORPUS[id] || null;
}
