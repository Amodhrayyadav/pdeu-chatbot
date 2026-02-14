declare module "pdf-parse/lib/pdf-parse.js" {
  type ParsedPdf = { text: string };
  export default function pdfParse(dataBuffer: Buffer): Promise<ParsedPdf>;
}
