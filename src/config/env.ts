import {
  BOUNDS,
  clampBoundedInt,
  containsControlChars,
  containsHtmlBrackets,
  stripUnsafeCharacters,
} from '../validation/inputValidation';

export interface AppConfig {
  appName: string;
  recordCount: number;
  pageSize: number;
  maxBookmarks: number;
  devPort: number;
  configWarnings: string[];
}

export type EnvSource = Record<string, string | boolean | undefined>;

const DEFAULT_APP_NAME = 'Meridian Atelier';

export function resolveAppConfig(envSource?: EnvSource): AppConfig {
  const source: EnvSource =
    envSource ?? ((import.meta as unknown as {env?: EnvSource}).env ?? {});
  const configWarnings: string[] = [];

  // App Name validation (reject control chars & HTML brackets)
  let appName = DEFAULT_APP_NAME;
  const rawName = source.VITE_APP_NAME;
  if (typeof rawName === 'string' && rawName.trim().length > 0) {
    if (containsControlChars(rawName) || containsHtmlBrackets(rawName)) {
      const cleaned = stripUnsafeCharacters(rawName).trim();
      appName =
        cleaned.length >= BOUNDS.MIN_APP_NAME_LENGTH
          ? cleaned.slice(0, BOUNDS.MAX_APP_NAME_LENGTH)
          : DEFAULT_APP_NAME;
      configWarnings.push(
        'Application name configuration contained disallowed characters and was sanitized.'
      );
    } else if (rawName.trim().length > BOUNDS.MAX_APP_NAME_LENGTH) {
      appName = rawName.trim().slice(0, BOUNDS.MAX_APP_NAME_LENGTH);
      configWarnings.push(
        `Application name exceeded ${BOUNDS.MAX_APP_NAME_LENGTH} characters and was truncated.`
      );
    } else if (rawName.trim().length < BOUNDS.MIN_APP_NAME_LENGTH) {
      configWarnings.push('Application name was too short and reset to default.');
    } else {
      appName = rawName.trim();
    }
  }

  const recordRes = clampBoundedInt(
    source.VITE_RECORD_COUNT,
    BOUNDS.MIN_RECORD_COUNT,
    BOUNDS.MAX_RECORD_COUNT,
    BOUNDS.DEFAULT_RECORD_COUNT,
    'Record count'
  );
  if (recordRes.warning) configWarnings.push(recordRes.warning);

  const pageSizeRes = clampBoundedInt(
    source.VITE_PAGE_SIZE,
    BOUNDS.MIN_PAGE_SIZE,
    BOUNDS.MAX_PAGE_SIZE,
    BOUNDS.DEFAULT_PAGE_SIZE,
    'Page size'
  );
  if (pageSizeRes.warning) configWarnings.push(pageSizeRes.warning);

  const bookmarksRes = clampBoundedInt(
    source.VITE_MAX_BOOKMARKS,
    BOUNDS.MIN_BOOKMARKS,
    BOUNDS.MAX_BOOKMARKS_CAP,
    BOUNDS.DEFAULT_MAX_BOOKMARKS,
    'Bookmark cap'
  );
  if (bookmarksRes.warning) configWarnings.push(bookmarksRes.warning);

  const portRes = clampBoundedInt(
    source.VITE_DEV_PORT,
    BOUNDS.MIN_PORT,
    BOUNDS.MAX_PORT,
    BOUNDS.DEFAULT_PORT,
    'Dev port'
  );
  if (portRes.warning) configWarnings.push(portRes.warning);

  return {
    appName,
    recordCount: recordRes.value,
    pageSize: pageSizeRes.value,
    maxBookmarks: bookmarksRes.value,
    devPort: portRes.value,
    configWarnings,
  };
}
