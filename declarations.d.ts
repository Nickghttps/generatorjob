declare module 'word-extractor' {
  export interface ExtractedWordDocument {
    getBody(): string;
    getHeaders?(options?: { includeFooters?: boolean }): string;
    getFooters?(): string;
  }

  export default class WordExtractor {
    extract(filePathOrBuffer: string | Buffer): Promise<ExtractedWordDocument>;
  }
}
