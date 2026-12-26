import { useInstructions } from "./api";
import { Loading } from "./Loading";

export function Instructions() {
  const { data, error } = useInstructions();
  if (!data) return <Loading error={error} />;

  return (
    <>
      <h1>Agent instructions</h1>
      <p>
        What the UnderCover Agent is told before it works a claim. Read only.
      </p>
      <section className="panel document">{data.text}</section>
    </>
  );
}
