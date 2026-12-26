import { useInstructions } from "./api";
import { useLanguage } from "./language";
import { Loading } from "./Loading";

export function Instructions() {
  const { t } = useLanguage();
  const { data, error } = useInstructions();
  if (!data) return <Loading error={error} />;

  return (
    <>
      <h1>{t.instructions}</h1>
      <p>{t.instructionsIntro}</p>
      <section className="panel document">{data.text}</section>
    </>
  );
}
