// Composants d'exercice partagés. Le contenu reste dans le HTML des leçons.
//
// QCM       <div class="exercice qcm"><p class="question">…</p>
//             <div class="choix"><button data-juste data-retour="…">…</button>…</div></div>
// Tri       <div class="exercice tri" data-cases="cle:Libellé|cle:Libellé">
//             <p data-case="cle" data-retour="…">élément</p>…</div>
// Saisie    <div class="exercice saisie" data-attendu="regex||regex" data-solution="git …" data-retour="…">
//             <p class="question">…</p></div>
// Les <pre class="copiable"> reçoivent un bouton « Copier ».
(() => {
  const creer = (balise, attributs = {}, ...enfants) => {
    const e = Object.assign(document.createElement(balise), attributs);
    e.append(...enfants);
    return e;
  };
  const zoneRetour = () => {
    const p = creer("p", { className: "retour" });
    p.setAttribute("role", "status");
    return p;
  };
  const afficher = (zone, juste, texte) =>
    zone.replaceChildren(creer("b", { textContent: juste ? "Oui. " : "Pas tout à fait. " }), texte);

  const melanger = (liste) => {
    for (let i = liste.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [liste[i], liste[j]] = [liste[j], liste[i]];
    }
    return liste;
  };

  document.querySelectorAll(".qcm").forEach((qcm) => {
    const choix = qcm.querySelector(".choix");
    const boutons = melanger([...choix.querySelectorAll("button")]);
    choix.append(...boutons);
    const retour = zoneRetour();
    qcm.append(retour);
    boutons.forEach((b) => b.addEventListener("click", () => {
      const juste = "juste" in b.dataset;
      b.classList.add(juste ? "juste" : "faux");
      b.disabled = true;
      if (juste) boutons.forEach((x) => (x.disabled = true));
      afficher(retour, juste, b.dataset.retour + (juste ? "" : " Essayez une autre réponse."));
    }));
  });

  document.querySelectorAll(".tri").forEach((tri) => {
    const cases = tri.dataset.cases.split("|").map((c) => c.split(":"));
    const elements = [...tri.querySelectorAll("[data-case]")];
    const bilan = creer("p", { className: "bilan" });
    bilan.setAttribute("role", "status");
    let faits = 0, justes = 0;
    elements.forEach((el) => {
      const retour = zoneRetour();
      const actions = creer("div", { className: "actions" });
      const texte = creer("span");
      texte.append(...el.childNodes);
      const boutons = cases.map(([cle, libelle]) => {
        const b = creer("button", { type: "button", textContent: libelle });
        b.addEventListener("click", () => {
          const juste = cle === el.dataset.case;
          boutons.forEach((x, i) => {
            x.disabled = true;
            if (cases[i][0] === el.dataset.case) x.classList.add("juste");
          });
          if (!juste) b.classList.add("faux");
          afficher(retour, juste, el.dataset.retour);
          faits++; if (juste) justes++;
          if (faits === elements.length)
            bilan.textContent = `${justes} sur ${elements.length} du premier coup.`;
        });
        return b;
      });
      actions.append(...boutons);
      el.replaceWith(creer("div", { className: "ligne" }, texte, actions, retour));
    });
    tri.append(bilan);
  });

  document.querySelectorAll(".saisie").forEach((bloc, i) => {
    const attendus = bloc.dataset.attendu.split("||").map((r) => new RegExp(`^${r}$`));
    const champ = creer("input", { type: "text", autocomplete: "off", spellcheck: false, id: `saisie-${i}` });
    champ.setAttribute("autocapitalize", "off");
    champ.setAttribute("aria-label", "Votre commande");
    const voir = creer("button", { type: "button", textContent: "Voir la solution", hidden: true });
    const form = creer("form", {}, champ, creer("button", { textContent: "Vérifier" }), voir);
    const retour = zoneRetour();
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const essai = champ.value.trim().replace(/\s+/g, " ").replace(/["']/g, "");
      if (!essai) return;
      const juste = attendus.some((r) => r.test(essai));
      afficher(retour, juste, juste ? bloc.dataset.retour : "Relisez la consigne et comparez l'ordre des arguments.");
      voir.hidden = juste;
    });
    voir.addEventListener("click", () => {
      retour.replaceChildren(creer("code", { textContent: bloc.dataset.solution }), " ", bloc.dataset.retour);
      champ.value = ""; champ.focus();
    });
    bloc.append(form, retour);
  });

  document.querySelectorAll("pre.copiable").forEach((pre) => {
    const b = creer("button", { type: "button", className: "copier", textContent: "Copier" });
    const cadre = creer("div", { className: "bloc" });
    pre.replaceWith(cadre);
    cadre.append(pre, b);
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(pre.textContent); b.textContent = "Copié"; }
      catch { b.textContent = "Échec"; }
      setTimeout(() => (b.textContent = "Copier"), 1500);
    });
  });
})();
