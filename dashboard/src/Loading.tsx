export function Loading({ error }: Readonly<{ error: string | undefined }>) {
  return error ? (
    <p role="alert">This page could not load. {error}</p>
  ) : (
    <p>Loading</p>
  );
}
