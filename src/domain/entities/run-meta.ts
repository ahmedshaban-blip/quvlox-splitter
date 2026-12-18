export interface RunMeta {
  readonly repo: string;
  readonly branch: string | null;
  readonly commit: string;
  readonly chunk: number;
  readonly source: string;
}
