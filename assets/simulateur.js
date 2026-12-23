// Simulateur de dépôt : un historique partagé, un ou plusieurs dossiers.
// Usage : <div class="simu" data-missions="avancer,deux"></div>
// Seules quelques commandes sont imitées ; les messages d'erreur reprennent ceux de Git 2.43.
(() => {
  const FICHIER = "accueil.txt";

  const MISSIONS = {
    avancer: {
      texte: "Dans un seul dossier, créez une branche <code>idee</code> et faites-la avancer d'un commit, sans que <code>main</code> bouge.",
      ok: (s) => s.branches.idee && s.branches.main === "c1" && s.branches.idee !== "c1",
    },
    refus: {
      texte: "Modifiez <code>accueil.txt</code> sans commiter, puis tentez de changer de branche. Lisez le refus.",
      ok: (s) => s.refusSwitch,
    },
    deux: {
      texte: "Ouvrez un second dossier pour avoir <code>main</code> et <code>idee</code> sous les yeux en même temps.",
      ok: (s) => s.dossiers.some((d) => d.branche === "main") && s.dossiers.some((d) => d.branche === "idee"),
    },
  };

  const etatInitial = () => ({
    commits: [{ id: "c1", parent: null, couloir: 0 }],
    branches: { main: "c1" },
    dossiers: [{ chemin: "atelier", branche: "main", sale: false }],
    ici: 0,
    refusSwitch: false,
  });

  const nomValide = (n) => /^[A-Za-z0-9][\w./-]*$/.test(n);

  function executer(s, ligne) {
    const mots = ligne.trim().split(/\s+/);
    const d = s.dossiers[s.ici];
    const erreur = (t) => ({ t, err: true });
    const occupe = (b) => s.dossiers.find((x) => x.branche === b);
    const trouver = (chemin) => {
      const nom = chemin.replace(/^\.\.\//, "").replace(/\/$/, "");
      return s.dossiers.findIndex((x) => x.chemin === nom);
    };

    if (/^echo .*>>? ?accueil\.txt$/.test(ligne)) {
      d.sale = true;
      return { t: `(${FICHIER} modifié dans ${d.chemin}/)` };
    }
    if (mots[0] === "cd") {
      const i = trouver(mots[1] || "");
      if (i < 0) return erreur(`cd: ${mots[1] || ""}: dossier introuvable`);
      s.ici = i;
      return { t: "" };
    }
    if (mots[0] !== "git") return erreur("Ce simulateur connaît echo … >> accueil.txt, cd et quelques commandes git.");

    const [, cmd, ...args] = mots;

    if (cmd === "status")
      return { t: `On branch ${d.branche}\n` + (d.sale ? `\tmodified:   ${FICHIER}` : "nothing to commit, working tree clean") };

    if (cmd === "commit") {
      if (!d.sale) return erreur(`On branch ${d.branche}\nnothing to commit, working tree clean`);
      if (!args.some((a) => /^-\w*a/.test(a))) return erreur("no changes added to commit (ajoutez -a : git commit -am \"message\")");
      const parent = s.branches[d.branche];
      const p = s.commits.find((c) => c.id === parent);
      const aEnfant = s.commits.some((c) => c.parent === parent && c.couloir === p.couloir);
      const couloir = aEnfant ? Math.max(...s.commits.map((c) => c.couloir)) + 1 : p.couloir;
      const id = `c${s.commits.length + 1}`;
      s.commits.push({ id, parent, couloir });
      s.branches[d.branche] = id;
      d.sale = false;
      return { t: `[${d.branche} ${id}] 1 file changed` };
    }

    if (cmd === "branch") {
      if (!args.length)
        return { t: Object.keys(s.branches).sort().map((b) => (b === d.branche ? "* " : occupe(b) ? "+ " : "  ") + b).join("\n") };
      const [n] = args;
      if (!nomValide(n)) return erreur("Le simulateur ne gère que : git branch, git branch <nom>");
      if (s.branches[n]) return erreur(`fatal: a branch named '${n}' already exists`);
      s.branches[n] = s.branches[d.branche];
      return { t: "" };
    }

    if (cmd === "switch" || cmd === "checkout") {
      const creer = args[0] === "-c" || args[0] === "-b";
      const n = creer ? args[1] : args[0];
      if (!n || !nomValide(n)) return erreur("fatal: missing branch or commit argument");
      if (creer) {
        if (s.branches[n]) return erreur(`fatal: a branch named '${n}' already exists`);
        s.branches[n] = s.branches[d.branche];
        d.branche = n;
        return { t: `Switched to a new branch '${n}'` };
      }
      if (!s.branches[n]) return erreur(`fatal: invalid reference: ${n}`);
      if (n === d.branche) return { t: `Already on '${n}'` };
      const autre = occupe(n);
      if (autre) return erreur(`fatal: '${n}' is already used by worktree at '../${autre.chemin}'`);
      if (d.sale && s.branches[n] !== s.branches[d.branche]) {
        s.refusSwitch = true;
        return erreur(`error: Your local changes to the following files would be overwritten by checkout:\n\t${FICHIER}\nPlease commit your changes or stash them before you switch branches.\nAborting`);
      }
      d.branche = n;
      return { t: `Switched to branch '${n}'` + (d.sale ? `\n(votre modification non commitée vous a suivi)` : "") };
    }

    if (cmd === "worktree") {
      const [action, ...reste] = args;
      if (action === "list")
        return { t: s.dossiers.map((x) => `${x.chemin.padEnd(18)} ${s.branches[x.branche]} [${x.branche}]`).join("\n") };
      if (action === "add") {
        let nouvelle = null;
        const i = reste.indexOf("-b");
        if (i >= 0) { nouvelle = reste[i + 1]; reste.splice(i, 2); }
        const [chemin, existante] = reste;
        if (!chemin) return erreur("usage: git worktree add <chemin> [-b <nouvelle-branche>] [<branche>]");
        if (!/^\.\.\/[\w.-]+\/?$/.test(chemin)) return erreur("Dans ce simulateur, placez le dossier à côté : ../nom");
        const nom = chemin.replace("../", "").replace(/\/$/, "");
        if (s.dossiers.some((x) => x.chemin === nom)) return erreur(`fatal: '../${nom}' already exists`);
        if (nouvelle !== null) {
          if (!nouvelle || !nomValide(nouvelle)) return erreur("error: switch `b' requires a value");
          if (s.branches[nouvelle]) return erreur(`fatal: a branch named '${nouvelle}' already exists`);
          if (existante && !s.branches[existante]) return erreur(`fatal: invalid reference: ${existante}`);
          s.branches[nouvelle] = s.branches[existante || d.branche];
        }
        const b = nouvelle || existante || nom;
        if (!s.branches[b]) {
          if (existante) return erreur(`fatal: invalid reference: ${b}`);
          s.branches[b] = s.branches[d.branche];
        }
        const autre = occupe(b);
        if (autre) return erreur(`fatal: '${b}' is already used by worktree at '../${autre.chemin}'`);
        s.dossiers.push({ chemin: nom, branche: b, sale: false });
        return { t: `Preparing worktree (${nouvelle || !existante ? `new branch '${b}'` : `checking out '${b}'`})\nHEAD is now at ${s.branches[b]}` };
      }
      if (action === "remove") {
        const i = trouver(reste[0] || "");
        if (i < 0) return erreur(`fatal: '${reste[0] || ""}' is not a working tree`);
        if (i === 0) return erreur(`fatal: '${reste[0]}' is a main working tree`);
        if (s.dossiers[i].sale) return erreur(`fatal: '${reste[0]}' contains modified or untracked files, use --force to delete it`);
        if (i === s.ici) return erreur("Revenez d'abord dans un autre dossier (cd ../atelier).");
        s.dossiers.splice(i, 1);
        if (s.ici > i) s.ici--;
        return { t: "" };
      }
    }
    return erreur("Commande hors du simulateur. Essayez-la dans un vrai dépôt.");
  }

  const echapper = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  function dessinerGraphe(s) {
    const x = (c) => 30 + s.commits.indexOf(c) * 92;
    const y = (c) => 26 + c.couloir * 58;
    const parId = Object.fromEntries(s.commits.map((c) => [c.id, c]));
    const etiquettes = {};
    Object.entries(s.branches).forEach(([b, id]) => (etiquettes[id] ||= []).push(b));
    // Une étiquette longue ne doit pas recouvrir le commit suivant : elle est posée dessous.
    const largeur = Math.max(...s.commits.map((c) => x(c) + Math.max(30, ...(etiquettes[c.id] || []).map((b) => b.length * 8 + 16))));
    const hauteur = Math.max(...s.commits.map((c) => y(c) + 30 + (etiquettes[c.id] || []).length * 19));
    let g = "";
    s.commits.forEach((c) => {
      if (c.parent) { const p = parId[c.parent]; g += `<path d="M${x(p)} ${y(p)} C${x(p) + 12} ${y(c)} ${x(p) + 40} ${y(c)} ${x(c)} ${y(c)}" fill="none" stroke="#19694a" stroke-width="3"/>`; }
    });
    s.commits.forEach((c) => {
      g += `<circle cx="${x(c)}" cy="${y(c)}" r="14" fill="#fff" stroke="#19694a" stroke-width="3"/><text x="${x(c)}" y="${y(c) + 4}" text-anchor="middle" font-size="11" fill="#1b2440">${c.id}</text>`;
      (etiquettes[c.id] || []).forEach((b, i) => {
        g += `<text x="${x(c) - 14}" y="${y(c) + 32 + i * 18}" font-size="13" font-weight="700" fill="#1b2440" stroke="#e1f3ea" stroke-width="5" paint-order="stroke">${echapper(b)}</text>`;
      });
    });
    const desc = Object.entries(s.branches).map(([b, id]) => `${b} pointe sur ${id}`).join(", ");
    return `<svg width="${largeur}" height="${hauteur}" role="img" aria-label="${echapper(desc)}">${g}</svg>`;
  }

  // Remonte l'historique d'une branche pour savoir ce que contient le dossier.
  const contenu = (s, d) => {
    const ids = [];
    for (let id = s.branches[d.branche]; id; id = s.commits.find((c) => c.id === id).parent) ids.unshift(id);
    return ids;
  };

  document.querySelectorAll(".simu").forEach((racine, n) => {
    const missions = (racine.dataset.missions || "").split(",").filter(Boolean).map((k) => ({ ...MISSIONS[k], fait: false }));
    let s = etatInitial();
    racine.innerHTML = `
      <div class="depot"><h3>Dépôt partagé (.git)</h3><div class="graphe"></div></div>
      <div class="dossiers"></div>
      ${missions.length ? `<ol class="missions">${missions.map((m) => `<li>${m.texte}</li>`).join("")}</ol>` : ""}
      <div class="terminal">
        <div class="journal" role="log" tabindex="0" aria-label="Terminal simulé"></div>
        <form><label for="simu-${n}"></label><input id="simu-${n}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Tapez une commande"><button>Exécuter</button></form>
        <div class="aides"></div>
      </div>`;
    const q = (sel) => racine.querySelector(sel);
    const journal = q(".journal"), champ = q("input");

    const rendre = () => {
      q(".graphe").innerHTML = dessinerGraphe(s);
      q(".dossiers").innerHTML = s.dossiers.map((d, i) => `
        <div class="dossier${i === s.ici ? " ici" : ""}"><strong>${echapper(d.chemin)}/</strong>${i === s.ici ? " (vous êtes ici)" : ""}
        <ul><li>branche : ${echapper(d.branche)}</li><li>${FICHIER} : ${contenu(s, d).join(" + ")}${d.sale ? ' <span class="sale">+ modif. non commitée</span>' : ""}</li></ul></div>`).join("");
      q("form label").textContent = `${s.dossiers[s.ici].chemin} $`;
      missions.forEach((m, i) => {
        if (!m.fait && m.ok(s)) m.fait = true;
        q(".missions").children[i].classList.toggle("fait", m.fait);
      });
    };
    const ecrire = (texte, classe) => {
      if (!texte) return;
      const l = document.createElement("div");
      l.className = classe; l.textContent = texte;
      journal.append(l); journal.scrollTop = journal.scrollHeight;
    };
    const lancer = (ligne) => {
      ecrire(`${s.dossiers[s.ici].chemin} $ ${ligne}`, "cmd");
      const r = executer(s, ligne);
      ecrire(r.t, r.err ? "err" : "");
      rendre();
    };
    q("form").addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (champ.value.trim()) lancer(champ.value.trim());
      champ.value = "";
    });
    const aide = (texte, action) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = texte;
      b.addEventListener("click", action);
      q(".aides").append(b);
    };
    ['echo "ligne" >> accueil.txt', 'git commit -am "message"', "git branch", "git worktree list"].forEach((c) => aide(c, () => lancer(c)));
    aide("Recommencer", () => { s = etatInitial(); missions.forEach((m) => (m.fait = false)); journal.replaceChildren(); rendre(); });
    rendre();
  });
})();
