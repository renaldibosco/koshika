// Koshika Practicals: ready-made dry-lab exercises a lecturer can run in a class.
// Every expected result below was produced by running the exercise on this site and
// reading the answer off the screen — nothing here is an estimate. If a bench changes
// its method, the figure printed here has to be re-checked, not adjusted to match.
(function () {
  "use strict";
  var K = window.Koshika, $ = K.$, esc = K.esc;

  var P = [
    {
      n: 1, title: "Read a gene you have never seen", bench: "workbench", benchName: "Sequence Workbench", mins: 30,
      level: "First year",
      aim: "Get from a raw sequence to the things a sequence can tell you on its own, before any database is involved.",
      steps: [
        "Open the Sequence Workbench and press Example. The sequence is the green fluorescent protein gene from the jellyfish <i>Aequorea victoria</i>.",
        "Read the four figures at the top. Write down the length and the GC content.",
        "Open the Translation tab. Note that all three reading frames are shown, and only one of them makes sense.",
        "Open the ORFs tab. An open reading frame is a stretch that starts at ATG and runs to a stop codon without hitting one in between.",
        "Open Restriction sites and find an enzyme that does not cut this sequence at all."
      ],
      expect: [
        "720 bp, 61.5% GC",
        "2 open reading frames of 30 codons or more",
        "The longest ORF translates to a 239 amino-acid protein"
      ],
      record: "Length, GC content, the reading frame that carries the protein, and one enzyme that does not cut.",
      discuss: "The gene is 720 bases and the protein is 239 amino acids. 239 × 3 = 717. Where did the other three bases go?"
    },
    {
      n: 2, title: "Design the primers for a PCR", bench: "primer", benchName: "Primer Studio", mins: 45,
      level: "First or second year",
      aim: "Choose a primer pair properly, and understand why the melting temperatures have to match.",
      steps: [
        "In the Sequence Workbench, press Example, then press <b>Send to Primer Studio</b>.",
        "Press Design. Read the table of pairs.",
        "Look at the Tm of the forward and the reverse primer in the top pair. They should be within about 2 °C of each other.",
        "Now deliberately pick a pair from further down the list with a larger Tm difference, and say what would go wrong in the machine.",
        "Check the self-complementarity column. A primer that folds on itself, or sticks to its partner, is making primer dimer instead of product."
      ],
      expect: [
        "Pairs with both primers near 60 °C and a Tm difference under 2 °C",
        "A product size inside the range you asked for",
        "GC content of each primer between 40% and 60%"
      ],
      record: "The chosen pair, both sequences 5′→3′, both Tm values, the product size, and one sentence on why you chose that pair over the next one.",
      discuss: "The annealing step is one temperature for both primers. What happens at 60 °C to a primer whose Tm is 52 °C?"
    },
    {
      n: 3, title: "Predict the gel before you pour it", bench: "gel", benchName: "Gel Simulator", mins: 30,
      level: "First year",
      aim: "Learn to say what a gel should look like, so that a gel that looks different is information rather than a surprise.",
      steps: [
        "Open the Gel Simulator and press Example. Three lanes appear beside a ladder.",
        "Look at lane 4. The simulator warns that the 60 bp band may run off the gel at this agarose percentage.",
        "Change the agarose from 1% to 2% and watch the small bands separate while the large ones bunch together.",
        "Add a lane of your own: type a few expected sizes and see where they land.",
        "Download the gel image. That image belongs in the practical record as the prediction, next to the real photograph."
      ],
      expect: [
        "Larger fragments near the top, smaller near the bottom, the spacing not linear",
        "At 2% agarose the 60 bp and 256 bp bands separate clearly; the 3,000 bp band stops moving usefully",
        "A warning when a band is outside the useful range of the gel you chose"
      ],
      record: "The predicted gel image, the agarose percentage, and the ladder used.",
      discuss: "Why does a higher percentage of agarose help small fragments and hurt large ones?"
    },
    {
      n: 4, title: "Is the difference real?", bench: "stats", benchName: "Stats & Graphs", mins: 45,
      level: "Any year",
      aim: "Decide whether two sets of readings differ, and say so in the form a report needs.",
      load: function () {
        K.handoff("stats", { groups: [
          { name: "Untreated", values: [112, 118, 109, 121, 115] },
          { name: "Treated", values: [143, 151, 139, 148, 155] }
        ] });
      },
      loadLabel: "Load these readings",
      steps: [
        "Press the button above. Two groups of five readings are loaded: an untreated control and a treated sample.",
        "Press Calculate and read the summary table: mean, standard deviation, and the 95% confidence interval of each mean.",
        "Read the test underneath. Note which test was used and that it does not assume the two groups have the same spread.",
        "Write the result out in a full sentence, the way it would appear in a report.",
        "Now change one treated reading from 155 to 115 and recalculate. Watch what one bad replicate does to the p value."
      ],
      expect: [
        "Untreated: mean 115.00, SD 4.743",
        "Treated: mean 147.20, SD 6.340",
        "t = −9.093, df = 7.410, p &lt; 0.0001"
      ],
      record: "The two means with their standard deviations, the test used, the t value, the degrees of freedom and the p value.",
      discuss: "The degrees of freedom came out 7.410, not 8. Why is it not a whole number, and what does that tell you about the test that was run?"
    },
    {
      n: 5, title: "Weigh out a buffer correctly", bench: "buffer", benchName: "Buffers & Media", mins: 30,
      level: "First year",
      aim: "Do the weigh-out arithmetic, and learn the two mistakes that waste a morning.",
      steps: [
        "Open Buffers & Media. Choose NaCl, set 150 mM, and set the volume to 500 mL.",
        "Read the mass and the working shown underneath it. Copy the working into your notebook by hand once.",
        "Now switch to the Buffer pair tab and make 50 mM Tris at pH 8.0. Note that it needs two chemicals, not one.",
        "Change the pH to 9.5 and read the warning that appears about how far that is from the pKa of Tris.",
        "On the Dilutions tab, work out how to make 500 mL of 1× TAE from a 50× stock."
      ],
      expect: [
        "150 mM NaCl in 500 mL = 4.383 g",
        "Tris at pH 8.0 needs Tris base and Tris-HCl together, in a ratio the page states",
        "A warning when the pH asked for is too far from that buffer's pKa to hold"
      ],
      record: "The mass weighed, the working, and the final volume. For the buffer pair, both masses and the pH.",
      discuss: "The page says to dissolve in about 80% of the final volume and make up to the mark at the end. What goes wrong if you add the full volume of water first?"
    },
    {
      n: 6, title: "What a protein is, from its sequence alone", bench: "protein", benchName: "Protein Properties", mins: 30,
      level: "Second year",
      aim: "Work out the properties you need before ordering, expressing or purifying a protein.",
      steps: [
        "Open Protein Properties and press Example. The protein is EGFP.",
        "Read the molecular weight and the isoelectric point.",
        "Read the net charge at pH 7, then ask what that implies for which ion-exchange column would bind it.",
        "Look at the extinction coefficient and the A280 of a 1 mg/mL solution. This is how you will measure its concentration.",
        "Open the hydropathy plot and look for a stretch hydrophobic enough to be a membrane span. This protein has none — confirm that for yourself."
      ],
      expect: [
        "239 amino acids, 26,941.5 Da",
        "pI 5.51, net charge −7.2 at pH 7",
        "GRAVY −0.467, aliphatic index 79.0"
      ],
      record: "Molecular weight, pI, net charge at pH 7, extinction coefficient, and your conclusion about whether it is a membrane protein.",
      discuss: "The pI is 5.51 and you are running the protein in a buffer at pH 7.4. Is it carrying a positive or a negative charge, and how do you know?"
    },
    {
      n: 7, title: "Choose a CRISPR guide, and defend the choice", bench: "crispr", benchName: "CRISPR Designer", mins: 45,
      level: "Second or third year",
      aim: "Pick a guide RNA on stated rules rather than on a tool's ranking, and know what the tool has not checked.",
      steps: [
        "Open CRISPR Designer and press Example. The target is the GFP gene again.",
        "Read how many guides were found, and how many scored 70 or better.",
        "Open the top guide and read every point it gained and lost, with the reason given for each.",
        "Find a guide further down that lost points, and say in one sentence why it is worse.",
        "Switch the enzyme to Cas12a and watch the number of sites collapse. Explain why, from the PAM.",
        "Read the warning at the bottom of the page about off-target checking, and say what still has to be done before anybody orders this guide."
      ],
      expect: [
        "720 bases searched, 119 SpCas9 guides found",
        "Switching to Cas12a (PAM TTTV) leaves only 2 sites in the same sequence",
        "Each score is broken down into the rule it came from"
      ],
      record: "The chosen guide 5′→3′, its PAM, the strand, the cut position, and the reason for choosing it over the runner-up.",
      discuss: "This bench only looks for off-target sites inside the sequence you pasted. The real genome is three billion bases. What does that mean about a guide that scores 100 here?"
    },
    {
      n: 8, title: "Turn qPCR readings into a fold change", bench: "assay", benchName: "Assay Analysis", mins: 45,
      level: "Second or third year",
      aim: "Do the ΔΔCt calculation, and see the assumption hidden inside it.",
      steps: [
        "Open Assay Analysis, stay on the qPCR tab and press Example. Three samples with three wells each are loaded.",
        "Press Calculate. Read ΔCt, then ΔΔCt, then the fold change for each sample.",
        "Note the ± range beside each fold change. A fold change without a spread is not a result.",
        "Press <b>Test these in Stats & Graphs</b> and run a t-test on the ΔCt values. A fold change that is not significant is not a finding.",
        "Open the Standard curve tab and press Example. Read the efficiency. Then ask whether the ΔΔCt calculation you just did was entitled to assume it."
      ],
      expect: [
        "Heat shock: 6.26× up (range 5.60 – 7.01)",
        "Salt stress: 0.29×, which is 3.5× down",
        "The standard curve gives a slope near −3.32 and an efficiency near 100%"
      ],
      record: "ΔCt for each sample, ΔΔCt, the fold change with its range, and the efficiency from the standard curve.",
      discuss: "2^−ΔΔCt assumes the amount of product doubles every cycle, for both the target and the reference gene. What should you do if the standard curve says the efficiency is 80%?"
    },
    {
      n: 9, title: "Build a tree and ask whether to believe it", bench: "align", benchName: "Alignment & Tree", mins: 60,
      level: "Second or third year",
      aim: "Align sequences, read the identity matrix, and see how the tree follows from it.",
      steps: [
        "Open Alignment &amp; Tree and press Example, then Align. Five sequences are aligned.",
        "Read the identity matrix before you look at the tree. Decide for yourself which two sequences are closest.",
        "Now look at the tree and check that it agrees with your reading of the matrix.",
        "Read the conserved-column count. A column marked * is one where every sequence has the same letter.",
        "Change the tree layout and the colouring. The picture changes; the data does not. Say why that matters when a tree appears in a paper."
      ],
      expect: [
        "5 sequences, 601 alignment columns, 432 fully conserved",
        "Lineage A1 and A2 are 97% identical; B1 and B2 are 95%",
        "The outgroup sits at 79–82% against everything else"
      ],
      record: "The identity matrix, the number of conserved columns, and the tree, with one sentence saying which grouping the matrix supports.",
      discuss: "This tree is built by neighbour joining from a distance matrix. It will always draw a tree, even from sequences that are not related at all. How would you tell the difference?"
    },
    {
      n: 10, title: "Name the bacterium you isolated", bench: "microbe", benchName: "Microbe ID", mins: 45,
      level: "Second or third year",
      aim: "Take the 16S sequence back from the sequencing service and work out how far it identifies the isolate, and where it stops.",
      steps: [
        "Open Microbe ID and press Example. It downloads a real 16S reference sequence from NCBI.",
        "Read the checks above the button before you search: length, ambiguous bases, and whether the conserved 16S regions are there. Say what each one is for.",
        "Press Identify. The search runs on NCBI's servers against the 16S of <b>type strains</b> — the one named reference culture for each species. It takes a few minutes, and longer when NCBI is busy.",
        "When it returns, do not read the top line first. Read the list of everything within half a per cent of it, and decide for yourself whether the species is settled.",
        "Read the ladder of thresholds and find where your number sits.",
        "Read \u201cWhat this does not tell you\u201d, and write down which of those limits applies to your own isolate.",
        "If you have a real .ab1 from a service, open it in the Sanger Viewer first, trim it, and press <b>Identify the organism</b>. That is the whole route, from the file in the email to a name you can defend."
      ],
      expect: [
        "The checks pass before anything is sent, and the sequence is recognised as 16S",
        "A table of type strains with identity and coverage, highest first",
        "Where several species sit within half a per cent, the bench names the <i>genus</i> and refuses the species",
        "Your identity placed on the Yarza 2014 ladder: 98.7% species, 94.5% genus, down to 75% phylum"
      ],
      record: "The top matches with their identities, the rank the number supports, and the name you are prepared to defend \u2014 with the reason you stopped at that rank.",
      discuss: "Suppose your isolate comes back at 99.6% to <i>Bacillus subtilis</i>, and three other <i>Bacillus</i> species are within 0.2% of that. Your partner writes <i>Bacillus subtilis</i> in the report. What is wrong with that, and what would you have to do to earn the species name?"
    },
    {
      n: 11, title: "Plan a cloning job and check it before spending money", bench: "plasmid", benchName: "Plasmid Studio", mins: 60,
      level: "Third year",
      aim: "Go from a plasmid map to a cloning plan, and catch the mistakes on screen instead of at the bench.",
      steps: [
        "Open Plasmid Studio and press Example. Read the length, the GC content and how many enzymes cut it exactly once.",
        "An enzyme that cuts once is useful; one that cuts three times will cut your insert out and chop it up. Find both kinds in the list.",
        "Choose two single cutters and set up a cloning plan with them.",
        "Press the button that sends the predicted digest to the Gel Simulator, and look at what you would expect to see.",
        "Work out the ligation ratio in Lab Calculators for the insert and vector sizes you have."
      ],
      expect: [
        "2,556 bp, 44.4% GC, 8 enzymes that cut exactly once",
        "6 open reading frames of 60 amino acids or more",
        "A predicted digest that can be sent straight to the gel"
      ],
      record: "The plasmid map, the two enzymes chosen, the expected fragment sizes, and the ligation ratio in ng.",
      discuss: "You chose two enzymes that each cut once. What do you have to check about where they cut, before the plan is any good?"
    }
  ];

  function card(p) {
    var h = '<article class="prac" id="prac' + p.n + '">';
    h += '<header class="prachead"><span class="pracno">' + p.n + '</span><div>';
    h += '<h3>' + esc(p.title) + '</h3>';
    h += '<p class="pracmeta">' + esc(p.benchName) + ' · about ' + p.mins + ' minutes · ' + esc(p.level) + '</p>';
    h += '</div></header>';
    h += '<p class="pracaim"><b>Aim.</b> ' + esc(p.aim) + '</p>';
    h += '<div class="pracbtns"><a class="btn sm" href="#/' + p.bench + '">Open ' + esc(p.benchName) + '</a>';
    if (p.load) h += '<button class="btn sm ghost" data-load="' + p.n + '">' + esc(p.loadLabel) + '</button>';
    h += '</div>';
    h += '<h4>What to do</h4><ol class="pracsteps">' + p.steps.map(function (s) { return "<li>" + s + "</li>"; }).join("") + '</ol>';
    h += '<h4>What you should get</h4><ul class="chk">' + p.expect.map(function (e) { return '<li><span class="si ok" data-ic="check"></span>' + e + '</li>'; }).join("") + '</ul>';
    h += '<p class="pracrec"><b>In the record.</b> ' + esc(p.record) + '</p>';
    h += '<p class="pracq"><b>To discuss.</b> ' + esc(p.discuss) + '</p>';
    return h + '</article>';
  }

  function render() {
    var host = $("tcList");
    if (!host) return;
    host.innerHTML = P.map(card).join("");
    K.fillIcons(host);
    host.querySelectorAll("[data-load]").forEach(function (b) {
      b.onclick = function () { var p = P.filter(function (x) { return x.n === +b.dataset.load; })[0]; if (p && p.load) p.load(); };
    });
  }

  K.views.teach = {
    init: function () {
      render();
      var pr = $("tcPrint");
      if (pr) pr.onclick = function () { window.print(); };
    },
    show: function () { }
  };
})();
