// Vercel serverless proxy: lets the website talk to NCBI from the browser.
// Only NCBI Primer-BLAST and E-utilities are allowed, same as the Android app.
const ALLOWED = [
  "https://www.ncbi.nlm.nih.gov/tools/primer-blast/",
  "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
];

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ status: 0, text: "POST only" }); return; }
  let data = req.body;
  if (typeof data === "string") { try { data = JSON.parse(data); } catch (e) { data = {}; } }
  const { method = "GET", url = "", body = "" } = data || {};
  if (!ALLOWED.some((a) => url.startsWith(a))) { res.status(400).json({ status: 0, text: "blocked" }); return; }
  try {
    const r = await fetch(url, {
      method: method === "POST" ? "POST" : "GET",
      headers: method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "DNA-Primer-Web" } : { "User-Agent": "DNA-Primer-Web" },
      body: method === "POST" ? body : undefined
    });
    const text = await r.text();
    res.status(200).json({ status: r.status, text });
  } catch (e) {
    res.status(200).json({ status: 0, text: "" });
  }
};
