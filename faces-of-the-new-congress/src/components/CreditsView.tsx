import type { LoadedDeck } from "../types";
import Icon from "./Icon";

/** Attribution for every portrait (credit, license or permission, source file) and for text adapted from Wikipedia. */
export default function CreditsView({ deck, onHome }: { deck: LoadedDeck; onHome: () => void }) {
  const people = [...deck.people].sort((a, b) => a.full_name.localeCompare(b.full_name));
  const demo = deck.meta.kind === "demo";
  return (
    <section className="credits" aria-labelledby="credits-title">
      <h2 id="credits-title" className="view-focus" tabIndex={-1}>Photo and text credits</h2>
      {demo ? (
        <p>The synthetic demo portraits are drawings made for this prototype by <code>scripts/make-demo-portraits.mjs</code>. They depict no one.</p>
      ) : (
        <>
          <p>
            Portraits come from Wikimedia Commons under the license or permission listed for each one, resized for this site.
            Public-domain status and permissions are as stated on each file’s Commons page on the day the roster was checked.
          </p>
          <p>
            Seat notes and background lines are adapted from Wikipedia’s{" "}
            <a href="https://en.wikipedia.org/wiki/List_of_new_members_of_the_120th_United_States_Congress" target="_blank" rel="noopener noreferrer">List of new members of the 120th United States Congress</a>{" "}
            (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>), shortened.
            Prior service is checked against the public-domain{" "}
            <a href="https://github.com/unitedstates/congress-legislators" target="_blank" rel="noopener noreferrer">congress-legislators</a> dataset.
          </p>
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Person</th><th scope="col">Photo credit</th><th scope="col">License or permission</th></tr></thead>
              <tbody>
                {people.map((p) => {
                  const file = p.sources.find((s) => s.supports.includes("portrait"));
                  return (
                    <tr key={p.id}>
                      <th scope="row">{p.full_name}</th>
                      <td>{file?.url ? <a href={file.url} target="_blank" rel="noopener noreferrer">{p.portrait_credit}</a> : p.portrait_credit}</td>
                      <td>{p.portrait_use_rights}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p><button className="btn btn-quiet" onClick={onHome}><Icon name="home" /> Back to home</button></p>
    </section>
  );
}
