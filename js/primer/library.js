/* Universal primer library. Sequences are written 5' -> 3'.
   Product sizes are approximate and vary between species. */
var LIBRARY = [
  { group: "Bacteria · 16S rRNA", items: [
    { name: "27F", seq: "AGAGTTTGATCMTGGCTCAG", dir: "F", pair: "1492R", size: "~1465 bp", use: "Near full-length 16S for bacterial ID (Sanger)." },
    { name: "1492R", seq: "TACGGYTACCTTGTTACGACTT", dir: "R", pair: "27F", size: "~1465 bp", use: "Reverse partner of 27F." },
    { name: "515F (Parada)", seq: "GTGYCAGCMGCCGCGGTAA", dir: "F", pair: "806R (Apprill)", size: "~290 bp", use: "V4 region, microbiome sequencing." },
    { name: "806R (Apprill)", seq: "GGACTACNVGGGTWTCTAAT", dir: "R", pair: "515F (Parada)", size: "~290 bp", use: "Reverse partner of 515F." },
    { name: "341F", seq: "CCTACGGGNGGCWGCAG", dir: "F", pair: "785R", size: "~465 bp", use: "V3–V4 region, Illumina amplicons." },
    { name: "785R", seq: "GACTACHVGGGTATCTAATCC", dir: "R", pair: "341F", size: "~465 bp", use: "Reverse partner of 341F." }
  ]},
  { group: "Fungi · ITS region", items: [
    { name: "ITS1", seq: "TCCGTAGGTGAACCTGCGG", dir: "F", pair: "ITS4", size: "500–800 bp", use: "Whole ITS1-5.8S-ITS2 for fungal ID." },
    { name: "ITS4", seq: "TCCTCCGCTTATTGATATGC", dir: "R", pair: "ITS1", size: "500–800 bp", use: "Reverse partner of ITS1 or ITS1F." },
    { name: "ITS1F", seq: "CTTGGTCATTTAGAGGAAGTAA", dir: "F", pair: "ITS4", size: "550–850 bp", use: "Fungus-biased forward primer." },
    { name: "ITS2", seq: "GCTGCGTTCTTCATCGATGC", dir: "R", pair: "ITS1F", size: "~300 bp", use: "Short ITS1 amplicon." },
    { name: "ITS3", seq: "GCATCGATGAAGAACGCAGC", dir: "F", pair: "ITS4", size: "~350 bp", use: "Short ITS2 amplicon." }
  ]},
  { group: "Eukaryotes · 18S / 28S", items: [
    { name: "NS1", seq: "GTAGTCATATGCTTGTCTC", dir: "F", pair: "NS4", size: "~1100 bp", use: "18S rRNA of fungi and other eukaryotes." },
    { name: "NS4", seq: "CTTCCGTCAATTCCTTTAAG", dir: "R", pair: "NS1", size: "~1100 bp", use: "Reverse partner of NS1." },
    { name: "LR0R", seq: "ACCCGCTGAACTTAAGC", dir: "F", pair: "LR5", size: "~900 bp", use: "28S (LSU) D1–D3 region." },
    { name: "LR5", seq: "TCCTGAGGGAAACTTCG", dir: "R", pair: "LR0R", size: "~900 bp", use: "Reverse partner of LR0R." }
  ]},
  { group: "Animals · DNA barcode (COI)", items: [
    { name: "LCO1490", seq: "GGTCAACAAATCATAAAGATATTGG", dir: "F", pair: "HCO2198", size: "~710 bp", use: "Folmer COI barcode for invertebrates and many animals." },
    { name: "HCO2198", seq: "TAAACTTCAGGGTGACCAAAAAATCA", dir: "R", pair: "LCO1490", size: "~710 bp", use: "Reverse partner of LCO1490." }
  ]},
  { group: "Plants · DNA barcode", items: [
    { name: "rbcLa-F", seq: "ATGTCACCACAAACAGAGACTAAAGC", dir: "F", pair: "rbcLa-R", size: "~600 bp", use: "Core plant barcode (rbcL)." },
    { name: "rbcLa-R", seq: "GTAAAATCAAGTCCACCRCG", dir: "R", pair: "rbcLa-F", size: "~600 bp", use: "Reverse partner of rbcLa-F." },
    { name: "matK-390F", seq: "CGATCTATTCATTCAATATTTC", dir: "F", pair: "matK-1326R", size: "~850 bp", use: "Core plant barcode (matK)." },
    { name: "matK-1326R", seq: "TCTAGCACACGAAAGTCGAAGT", dir: "R", pair: "matK-390F", size: "~850 bp", use: "Reverse partner of matK-390F." },
    { name: "trnL-c", seq: "CGAAATCGGTAGACGCTACG", dir: "F", pair: "trnL-d", size: "250–800 bp", use: "Chloroplast trnL intron." },
    { name: "trnL-d", seq: "GGGGATAGAGGGACTTGAAC", dir: "R", pair: "trnL-c", size: "250–800 bp", use: "Reverse partner of trnL-c." }
  ]},
  { group: "Vectors · sequencing and colony PCR", items: [
    { name: "M13 Forward (-20)", seq: "GTAAAACGACGGCCAGT", dir: "F", pair: "M13 Reverse", size: "insert + ~100–200 bp", use: "pUC, pGEM-T, TOPO and other lacZ vectors." },
    { name: "M13 Reverse", seq: "CAGGAAACAGCTATGAC", dir: "R", pair: "M13 Forward (-20)", size: "insert + ~100–200 bp", use: "Reverse partner of M13 Forward." },
    { name: "T7 promoter", seq: "TAATACGACTCACTATAGGG", dir: "F", pair: "T7 terminator", size: "insert + ~300 bp (pET)", use: "pET and many T7 vectors." },
    { name: "T7 terminator", seq: "GCTAGTTATTGCTCAGCGG", dir: "R", pair: "T7 promoter", size: "insert + ~300 bp (pET)", use: "Reverse partner of T7 promoter." },
    { name: "SP6", seq: "ATTTAGGTGACACTATAG", dir: "R", pair: "T7 promoter", size: "vector dependent", use: "pGEM and SP6 vectors." },
    { name: "T3", seq: "ATTAACCCTCACTAAAGGGA", dir: "F", pair: "T7 promoter", size: "vector dependent", use: "pBluescript and T3 vectors." },
    { name: "CMV forward", seq: "CGCAAATGGGCGGTAGGCGTG", dir: "F", pair: "BGH reverse", size: "insert + ~250 bp", use: "pcDNA3 and CMV mammalian vectors." },
    { name: "BGH reverse", seq: "TAGAAGGCACAGTCGAGG", dir: "R", pair: "CMV forward", size: "insert + ~250 bp", use: "Reverse partner of CMV forward." },
    { name: "pGEX 5'", seq: "GGGCTGGCAAGCCACGTTTGGTG", dir: "F", pair: "pGEX 3'", size: "insert + ~180 bp", use: "GST fusion vectors (pGEX)." },
    { name: "pGEX 3'", seq: "CCGGGAGCTGCATGTGTCAGAGG", dir: "R", pair: "pGEX 5'", size: "insert + ~180 bp", use: "Reverse partner of pGEX 5'." }
  ]}
];
