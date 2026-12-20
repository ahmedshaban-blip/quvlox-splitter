import { defaultSplitOptions } from '../../domain/entities/split-options.ts';
import { ChunkSize } from '../../domain/values/chunk-size.ts';
import type { FormState } from './form-state.ts';
import { chunkChars } from './select-model.ts';

function splitList(value: string): string[] {
  return value.split(',').map((item) => item.trim()).filter((item) => item !== '');
}

/** How the repository is fetched, with the chunk the caller already validated. */
export function fetchOptions(form: FormState, chunk: ChunkSize) {
  return {
    ...defaultSplitOptions(),
    chunk,
    include: splitList(form.include),
    exclude: splitList(form.exclude),
    libPrefix: '',
  };
}

/** How the ticked files are packed, from the same form. */
export function packOptions(form: FormState) {
  return {
    ...defaultSplitOptions(),
    chunk: ChunkSize.fromChars(chunkChars(form)),
    include: splitList(form.include),
    exclude: splitList(form.exclude),
    libPrefix: '',
  };
}
