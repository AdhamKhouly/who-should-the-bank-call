import { SiteFooter, SiteNav } from '../components/SiteNav'
import { sources, team } from '../data/project'
import './credits.css'

const assets = [
  { what: 'Office furniture in the home page call centre (desks, chairs, screens, keyboards, lamps, walls)', title: 'Furniture Kit', by: 'Kenney', lic: 'CC0 1.0', licUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', url: 'https://kenney.nl/assets/furniture-kit', via: 'kenney.nl', change: 'recoloured' },
  { what: '3D rotary telephone on the home page', title: 'Phone', by: 'Poly by Google', lic: 'CC BY 3.0', licUrl: 'https://creativecommons.org/licenses/by/3.0/', url: 'https://poly.pizza/m/esa-gfuZgup', via: 'Poly Pizza', change: 'simplified and compressed' },
  { what: 'Desk telephone, home page (simplified view)', title: 'White and black IP desk phone', by: 'Giorgio Trovato', lic: 'Unsplash License', licUrl: 'https://unsplash.com/license', url: 'https://unsplash.com/photos/_geAgtjqLzY', via: 'Unsplash', change: 'resized and tinted' },
  { what: 'Empty call centre, home page', title: 'Callcentre.jpg', by: 'Petiatil', lic: 'Public domain', licUrl: 'https://commons.wikimedia.org/wiki/File:Callcentre.jpg', url: 'https://commons.wikimedia.org/wiki/File:Callcentre.jpg', via: 'Wikimedia Commons', change: 'resized and tinted' },
  { what: 'Call centre, Explore page', title: 'Telecontact orel.jpg', by: 'Rediys', lic: 'CC BY-SA 4.0', licUrl: 'https://creativecommons.org/licenses/by-sa/4.0', url: 'https://commons.wikimedia.org/wiki/File:Telecontact_orel.jpg', via: 'Wikimedia Commons', change: 'resized, cropped and tinted; this version is shared under the same licence' },
  { what: 'Rua Augusta Arch, Lisbon', title: 'Rua Augusta Arch.jpg', by: 'Mark Fischer', lic: 'CC BY-SA 2.0', licUrl: 'https://creativecommons.org/licenses/by-sa/2.0', url: 'https://commons.wikimedia.org/wiki/File:Rua_Augusta_Arch.jpg', via: 'Wikimedia Commons', change: 'resized, cropped and tinted; this version is shared under the same licence' },
  { what: 'Financial statement and calculator, Explore page', title: 'Analyzing Financial Data (5099605109).jpg', by: 'Dave Dugdale', lic: 'CC BY-SA 2.0', licUrl: 'https://creativecommons.org/licenses/by-sa/2.0', url: 'https://commons.wikimedia.org/wiki/File:Analyzing_Financial_Data_(5099605109).jpg', via: 'Wikimedia Commons', change: 'resized, cropped and tinted; this version is shared under the same licence' },
]

export default function Credits() {
  return (
    <>
      <SiteNav />
      <main id="main" className="credits page">
        <h1>Sources and credits</h1>

        <h2>Project sources</h2>
        <ul>{sources.map((s) => <li key={s}>{s}</li>)}</ul>
        <p>Notebook with all code and output: <a href={team.notebookUrl}>{team.notebookUrl.replace('https://', '')}</a></p>

        <h2>Where the numbers come from</h2>
        <p>Every figure on this site is taken from the team's Phase II notebook and final slide deck. Curves and counts for the test set (ROC, precision and recall, cumulative gains, the threshold explorer and the call field) are computed from the model's saved test-set scores. No model was refitted for the website, and no client-level data is published: the call field uses only each test call's rank and outcome.</p>
        <p>Demonstrations on the Learn page that are marked as illustrations use invented points for teaching and are not project results.</p>

        <h2>Photographs and 3D model</h2>
        <table>
          <thead><tr><th>Used for</th><th>Work and creator</th><th>Licence</th><th>Changes</th></tr></thead>
          <tbody>
            {assets.map((a) => (
              <tr key={a.url}><td>{a.what}</td><td><a href={a.url}>“{a.title}”</a> by {a.by}, via {a.via}</td><td><a href={a.licUrl}>{a.lic}</a></td><td>{a.change}</td></tr>
            ))}
          </tbody>
        </table>

        <h2>The presentation</h2>
        <p>The presentation at <a href="/present">/present</a> is the team's original PowerPoint, unchanged: 18 slides exported by PowerPoint itself as images, including each click-by-click build. The photographs on those slides are the ones the team chose for the deck. Only the fade and Morph motion between states is replaced by a cross-fade.</p>
        <p>The optional narration was generated on a laptop with Kokoro v1.0, an open-source text-to-speech model (Apache 2.0). It is a synthetic voice reading scripts based on the deck's own speaker notes, provided as an accessibility accommodation. Website typefaces are Sofia Sans and Sofia Sans Extra Condensed (SIL Open Font License).</p>

        <h2>How this site was made</h2>
        <p>The website, its charts and the narration scripts were produced with Claude (Anthropic) from the team's own notebook, deck and results, and checked against them number by number. The analysis itself is the team's work; the notebook has its own disclosure of AI use.</p>
      </main>
      <SiteFooter />
    </>
  )
}
