// Koshika server proxy (Vercel function).
// Lets the browser reach public science APIs that do not allow direct browser calls (NCBI BLAST, Primer-BLAST).
// Only the hosts below are allowed, so it cannot be used as an open proxy.
const ALLOWED = [
  "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/",
  "https://blast.ncbi.nlm.nih.gov/Blast.cgi",
  "https://www.ncbi.nlm.nih.gov/tools/primer-blast/",
  "https://www.ebi.ac.uk/europepmc/webservices/rest/",
  "https://files.rcsb.org/download/",
  "https://data.rcsb.org/rest/v1/",
  "https://subtiwiki.uni-goettingen.de/v5/api/",
  "https://rest.uniprot.org/",
  "https://alphafold.ebi.ac.uk/files/",
  "https://alphafold.ebi.ac.uk/api/",
  "https://rest.ensembl.org/",
  "https://reactome.org/ContentService/"
];
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ status: 0, text: "POST only" });
  let d = req.body;
  if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { d = {}; } }
  const { url = "", method = "GET", body = "", contentType = "" } = d || {};
  if (!ALLOWED.some((a) => url.startsWith(a))) return res.status(400).json({ status: 0, text: "host not allowed" });
  try {
    const headers = { "User-Agent": "Koshika/1.0 (+https://github.com/renaldibosco/koshika)" };
    if (method === "POST") headers["Content-Type"] = contentType || "application/x-www-form-urlencoded";
    const r = await fetch(url, { method: method === "POST" ? "POST" : "GET", headers, body: method === "POST" ? body : undefined });
    const text = await r.text();
    res.status(200).json({ status: r.status, text });
  } catch (e) {
    res.status(200).json({ status: 0, text: "" });
  }
};
