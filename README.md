# Koshika · India's Dry Laboratory

![license](https://img.shields.io/badge/license-MIT-green?style=flat-square) ![stack](https://img.shields.io/badge/stack-HTML_·_JS_·_Vercel_·_Supabase-4338ca?style=flat-square)

**कोशिका (koshika) = "cell".** A free, phone-friendly dry laboratory for Indian students, teachers and small labs, connected live to the world's public biology databases.

## Benches

| Bench | What it does | Data source |
|---|---|---|
| 🧪 Sequence Workbench | FASTA/GenBank import, GC/AT, base counts, mass, GC plot, reverse complement, 3-frame translation, ORF finder, 20 restriction enzymes, export FASTA/GenBank/JSON/CSV | runs in the browser |
| 🧬 Primer Studio | Primer3-method design, universal primers, primer check, Primer-BLAST specificity, any product size | engine from DNA Primer + NCBI |
| 🎯 BLAST | blastn / blastp / blastx / tblastn, organism filter, identity, coverage, alignments, CSV | NCBI BLAST URL API |
| 🧊 3D Structures | Any PDB ID or your own .pdb, cartoon/stick/sphere/surface, spin | RCSB PDB + 3Dmol.js |
| 🔎 NCBI Search | Nucleotide, Protein, Gene, PubMed; open sequences in the Workbench or Primer Studio | NCBI E-utilities |
| 🦠 Bacillus Wiki | Live gene pages for *B. subtilis* 168: description, location map, DNA, papers, primer design | NCBI Gene + PubMed |
| 📚 Literature | 40M+ papers, open-access filter, Indian-authors filter, abstracts, full-text links | Europe PMC |
| 👤 Account & Saved | Email sign-in; save sequences, genes, papers, BLAST results, structures | Supabase (optional) |

Without accounts switched on, saved items stay on the user's device.

## Run it

No build step. Any static server works for the browser parts:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

BLAST and Primer-BLAST need the `/api` functions, so use Vercel for the full site.

## Deploy on Vercel (free)

1. vercel.com → **Add New → Project** → import `koshika`.
2. Framework preset: **Other**. No build command. **Deploy**.

## Turn on accounts (Supabase, free)

1. supabase.com → **New project** (any name, region **Mumbai**).
2. **SQL Editor → New query** → paste `supabase/schema.sql` → **Run**.
3. **Project Settings → API** → copy the **Project URL** and the **anon public** key into `js/config.js`.
4. **Authentication → URL Configuration** → set **Site URL** to your Vercel address.

The anon key is designed to be public. Row Level Security in `schema.sql` lets each user read and change only their own saved items.

## Project layout

```
index.html        app shell and all bench views
primer.html       Primer Studio (embedded)
css/app.css       design system
js/core.js        router, network, storage, saved items
js/seq.js         sequence toolkit
js/*.js           one file per bench
js/primer/        primer design engine
api/proxy.js      allow-listed proxy for NCBI BLAST, E-utilities, Europe PMC, RCSB
api/ncbi.js       proxy used by Primer Studio
supabase/         database schema
vendor/           3Dmol.js and supabase-js (bundled copies)
```

## Roadmap

- Lab-tested primer database from Indian labs
- More organism wikis: fungi, algae, Indian crops and pathogens
- Multiple alignment and phylogenetic trees
- Thesis library for Indian colleges
- Partnership with IBDC for Indian data

## Credits

Built by **Paul Renaldi**, B.Sc. Biotechnology, Arignar Anna College (Arts & Science), Krishnagiri.
Data from NCBI, Europe PMC and RCSB PDB; please cite the original sources in your work.

**License:** MIT, see [LICENSE](LICENSE). Bundled libraries keep their own licences (see `vendor/README.md`).
