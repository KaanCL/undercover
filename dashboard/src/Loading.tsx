import { useLanguage } from "./language";

export function Loading({ error }: Readonly<{ error: string | undefined }>) {
  const { t } = useLanguage();
  return error ? (
    <p role="alert">
      {t.loadFailed} {error}
    </p>
  ) : (
    <p>{t.loading}</p>
  );
}
