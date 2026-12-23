#!/usr/bin/env bash
# Prépare l'exercice de la leçon 6 : un dépôt « boutique » et le worktree d'un agent.
# Crée deux dossiers dans le dossier courant : boutique/ et boutique-facture/.
# Ne touche à rien d'autre. Pour tout effacer : supprimez ces deux dossiers.
set -euo pipefail

for dossier in boutique boutique-facture; do
  if [ -e "$dossier" ]; then
    echo "Le dossier « $dossier » existe déjà ici. Supprimez-le ou changez de dossier." >&2
    exit 1
  fi
done

commit() { # commit <dossier> <auteur> <message>
  git -C "$1" add -A
  git -C "$1" -c user.name="$2" -c user.email="exercice@example.invalid" \
    -c commit.gpgsign=false commit -q -m "$3"
}

git init -q boutique
git -C boutique symbolic-ref HEAD refs/heads/main

# Point de départ commun : formater_prix reçoit un montant en centimes.
cat > boutique/prix.sh <<'FIN'
# formater_prix <centimes>
formater_prix() { printf '%d,%02d €\n' "$(($1 / 100))" "$(($1 % 100))"; }
FIN
cat > boutique/panier.sh <<'FIN'
. ./prix.sh
formater_prix 1250
FIN
cat > boutique/tests.sh <<'FIN'
# Compare la sortie de chaque script avec le fichier .attendu du même nom.
echecs=0
for attendu in *.attendu; do
  nom="${attendu%.attendu}"
  obtenu="$(bash "$nom.sh")"
  if [ "$obtenu" = "$(cat "$attendu")" ]; then
    echo "ok     $nom"
  else
    echo "ÉCHEC  $nom : attendu « $(cat "$attendu") », obtenu « $obtenu »"
    echecs=1
  fi
done
exit "$echecs"
FIN
echo '12,50 €' > boutique/panier.attendu
commit boutique "Vous" "Afficher le total du panier"

# L'agent travaille dans son worktree, sur sa branche.
git -C boutique worktree add -q -b agent/facture ../boutique-facture
cat > boutique-facture/facture.sh <<'FIN'
. ./prix.sh
formater_prix 4200
FIN
echo '42,00 €' > boutique-facture/facture.attendu
commit boutique-facture "Agent" "Ajouter la facture"

# Pendant ce temps, vous changez formater_prix sur main.
cat > boutique/prix.sh <<'FIN'
# formater_prix <euros> <centimes>
formater_prix() { printf '%d,%02d €\n' "$1" "${2:-0}"; }
FIN
cat > boutique/panier.sh <<'FIN'
. ./prix.sh
formater_prix 12 50
FIN
commit boutique "Vous" "Passer les euros et les centimes séparément"

echo "Prêt. Votre dossier : boutique/ (main). Celui de l'agent : boutique-facture/ (agent/facture)."
