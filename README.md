# ToscaColor

Application de coloriage pour les 5-15 ans. Mobile-first, pensée iPad et iPhone.
Tout reste sur l'appareil : aucun compte, aucune publicité, aucun envoi réseau.

## Lancer en local

```bash
npm install
npm run dev
```

## État : étapes 1 et 2 terminées

### Le moteur

- **Pot de peinture** — remplissage par zone borné par le trait du modèle, avec
  dilatation d'un pixel pour supprimer le liseré blanc le long des contours.
- **Deux calques** — la couleur est peinte *sous* le trait noir. La gomme ne peut
  donc jamais entamer le modèle.
- **Mode facile** — le pinceau est bridé à la zone touchée en premier : l'enfant
  ne dépasse pas.
- **Pinceau par défaut**, puis pot, crayon, feutre, gomme ; trois épaisseurs, 30 couleurs dont six à
  paillettes. Le semis de paillettes est déterministe : chaque geste porte sa
  graine, donc les mêmes éclats retombent au même endroit à l'écran, après une
  annulation, et sur l'impression 300 dpi.
- **Annuler / refaire** sur 40 étapes, par retouche de la zone modifiée
  (l'historique ne consomme pas toute la mémoire).
- **Zoom et déplacement** à deux doigts, molette sur ordinateur.
- **Apple Pencil** — pression et inclinaison, rejet de la paume.
- **Journal des gestes** — chaque action est consignée puis sauvegardée avec
  l'œuvre. C'est lui qui permet de réimprimer en 300 dpi, et il ouvrira la voie
  au rejeu accéléré.

### L'atelier

- **Plein écran** : le dessin occupe tout l'écran et les outils passent
  au-dessus, dans une barre flottante qu'on déplace par sa poignée — sa place
  est retenue d'une fois sur l'autre, parce qu'aucune position par défaut ne
  convient à tous les dessins.
- **La palette occupe la première ligne**, les paillettes en tête : c'est ce
  qu'un enfant cherche en premier. Les ustensiles sont descendus dans un menu
  qui se déplie vers le haut, chacun avec sa couleur.
- **Sauvegarde automatique** dans IndexedDB, reprise d'un coloriage en cours,
  galerie « Mes coloriages », signature au prénom de l'enfant.
- **10 coloriages licorne originaux**, classés en deux niveaux.

### Une photo en coloriage

Un enfant choisit une photo, un curseur règle la quantité de détails, et
l'aperçu se met à jour immédiatement. Tout se calcule sur l'appareil : la photo
n'est envoyée nulle part et ça fonctionne sans réseau.

La détection se fait **toujours en petit**, quelle que soit la taille demandée,
et c'est le choix qui décide de tout : à 450 pixels de large, une mèche de
cheveux n'est plus un contour alors qu'un visage en reste un. Le curseur élargit
cette fenêtre. Le trait, lui, est fabriqué ensuite à la résolution voulue, donc
il reste net à l'impression — et l'aperçu montre exactement ce qui sortira.

Le traitement enchaîne luminance et étalement du contraste, flou, gradient de
Sobel, puis :

- **affinage sur la crête** — on ne garde que le maximum local dans la direction
  du gradient. Un seuil brut donne des bourrelets dentelés ; ici il reste un
  trait d'un pixel, qu'on épaissit ensuite volontairement ;
- **double seuil avec propagation** — les pixels francs amorcent le contour, les
  faibles ne sont gardés que s'ils s'y rattachent. C'est ce qui répare les traits
  interrompus sans ramener le grain ;
- **effacement des zones grouillantes** — la vraie différence entre un contour et
  une texture n'est ni sa force ni sa longueur, c'est sa densité. Dans une touffe
  de cheveux un pixel sur quatre est un contour ; un vrai contour est une ligne
  seule au milieu du vide. Et une zone qu'on ne peut pas colorier n'a rien à
  faire sur un coloriage ;
- **suppression des taches courtes**, puis **effacement du bord de la photo**,
  contour franc mais étranger au sujet ;
- **dilatation du trait**, qui referme les contours restés ouverts. C'est le
  point critique : sans elle, le pot de peinture s'échappe au premier
  remplissage et le coloriage est fichu.

Le modèle est produit d'emblée en 300 dpi, donc une photo s'imprime aussi net
qu'un coloriage de la bibliothèque, en moins d'une seconde.

### Sortie et impression

- **Impression A4 à 300 dpi** (2480 × 3508 px). Le calque d'écran n'est pas
  agrandi : le modèle est rerasterisé depuis le SVG et les gestes sont rejoués à
  l'échelle, donc le trait reste net. Sur iPad, la boîte d'impression de Safari
  propose « Enregistrer en PDF » — c'est l'export PDF, sans dépendance.
- **Partage natif** (Photos, Fichiers, Mail, AirDrop) quand l'appareil le
  propose, téléchargement classique sinon.
- **Signature** — prénom et date posés sur l'œuvre au moment de la sortie.
- **Portail parental** devant l'impression, l'envoi et l'effacement total : une
  multiplication, valable deux minutes pour ne pas la redemander à chaque geste.

### Installation et hors ligne

L'application est **entièrement autonome**. Les coloriages sont dessinés par le
programme, pas téléchargés ; les polices sont embarquées dans le bundle ; la
sauvegarde, l'impression et le partage se font sur l'appareil. Une fois la page
ouverte une première fois, **aucune requête ne part vers le réseau** — vérifié :
zéro requête externe au chargement.

Le service worker précharge les 18 fichiers de l'application dès la première
visite. Un bandeau dans la bibliothèque dit où on en est :

| Ce qui s'affiche | Ce que ça veut dire |
| --- | --- |
| `Préparation…` | le préchargement est en cours, quelques secondes |
| `✓ Marche sans réseau` | tout est sur l'appareil, le Wi-Fi peut être coupé |
| `Réseau nécessaire` | pas de HTTPS : le service worker ne peut pas s'installer |

Installable sur l'écran d'accueil (manifeste, icônes, mode `standalone`, aucune
orientation forcée), ce qui masque la barre Safari et empêche du même coup
l'enfant de sortir de l'application d'un geste.

Testé serveur arrêté : la page se recharge, les dix coloriages s'ouvrent, les
paillettes fonctionnent, et l'export 300 dpi sort normalement.

## Mise en ligne

Le dépôt se publie tout seul : **un tag Git déclenche la compilation et l'envoi
sur le VPS Ionos**, à l'adresse `https://tosca.walautao.fr`.

```bash
git tag v0.1.0
git push origin v0.1.0
```

Le workflow [`deploy.yml`](.github/workflows/deploy.yml) compile, copie `dist/`
sur le serveur par rsync, vérifie que le site répond en 200, puis crée la
release GitHub avec l'archive du build. Chaque push sur `main` passe de son côté
par [`ci.yml`](.github/workflows/ci.yml) : types et compilation, rien de plus.

### Secrets à renseigner une seule fois

Dans **Settings → Secrets and variables → Actions** du dépôt :

| Secret | Contenu | Obligatoire |
| --- | --- | --- |
| `VPS_HOST` | l'IP ou le nom du VPS Ionos | oui |
| `VPS_USER` | l'utilisateur SSH de déploiement | oui |
| `VPS_SSH_KEY` | la **clé privée** correspondante, en entier | oui |
| `VPS_PATH` | dossier cible, `/var/www/tosca` par défaut | non |
| `VPS_PORT` | port SSH, `22` par défaut | non |
| `VPS_KNOWN_HOSTS` | sortie de `ssh-keyscan <host>` | recommandé |

Sans `VPS_KNOWN_HOSTS`, le runner accepte l'empreinte du serveur à l'aveugle au
premier contact. L'épingler ferme cette porte.

Créer une clé dédiée au déploiement plutôt que réutiliser une clé personnelle :

```bash
ssh-keygen -t ed25519 -f ~/.ssh/tosca_deploy -C "github-actions@toscacolor"
ssh-copy-id -i ~/.ssh/tosca_deploy.pub utilisateur@ip-du-vps
ssh-keyscan ip-du-vps            # à coller dans VPS_KNOWN_HOSTS
cat ~/.ssh/tosca_deploy          # à coller dans VPS_SSH_KEY
```

### Préparation du serveur, une fois

```bash
apt update && apt install -y nginx certbot python3-certbot-nginx rsync
mkdir -p /var/www/tosca
curl -fsSL https://raw.githubusercontent.com/wdemirdjian-14/toscacolor/main/deploy/nginx-tosca-app.conf \
  > /etc/nginx/snippets/tosca-app.conf
curl -fsSL https://raw.githubusercontent.com/wdemirdjian-14/toscacolor/main/deploy/nginx-tosca.conf \
  > /etc/nginx/sites-available/tosca
ln -sf /etc/nginx/sites-available/tosca /etc/nginx/sites-enabled/tosca
nginx -t && systemctl reload nginx
certbot --nginx -d tosca.walautao.fr
```

Le HTTPS n'est pas optionnel : sans lui, le service worker ne s'enregistre pas,
donc ni installation sur l'écran d'accueil ni mode hors ligne.

Le compte de déploiement, à créer une fois lui aussi, n'a ni mot de passe ni
sudo et ne peut écrire que dans le dossier du site :

```bash
useradd -m -s /bin/bash tosca
mkdir -p /home/tosca/.ssh && chmod 700 /home/tosca/.ssh
echo "<clé publique de déploiement>" > /home/tosca/.ssh/authorized_keys
chmod 600 /home/tosca/.ssh/authorized_keys
chown -R tosca:tosca /home/tosca/.ssh
chown -R tosca:www-data /var/www/tosca
```

### Mettre à jour la configuration nginx

Seul le snippet se remplace. **Ne jamais réécrire le vhost** une fois le
certificat émis : il contient les blocs de Certbot.

```bash
curl -fsSL https://raw.githubusercontent.com/wdemirdjian-14/toscacolor/main/deploy/nginx-tosca-app.conf \
  > /etc/nginx/snippets/tosca-app.conf
nginx -t && systemctl reload nginx
```

Pour publier à la main, sans passer par un tag :
`./deploy/deploy.sh utilisateur@ip-du-vps`.

## Lire et écrire

Un second atelier, pour apprendre les lettres. Quatre moments par lettre :
**écouter** le son, le **dire** et se réécouter, l'**écrire** au stylet, puis la
**retrouver** parmi d'autres.

### Ce qui est tenu pour acquis

- **Le son de la lettre, jamais son nom.** « bé » + « a » ne donne pas « ba ».
  C'est le point qui décide de tout le reste, et l'erreur la plus répandue.
- **On lit en script, on écrit en capitales puis en cursive.** À cinq ans, c'est
  la capitale. La cursive viendra.
- **Le geste compte plus que la forme.** Un O tracé à l'envers ressemble à un O,
  mais ne s'attachera jamais. Chaque lettre est donc décrite par son *ductus* :
  l'ordre des traits, leur point de départ et leur sens.
- **L'ordre n'est pas alphabétique.** Voyelles d'abord, puis les consonnes qu'on
  peut tenir avec la voix (`ffff`, `ssss`, `mmmm`), qui glissent dans la voyelle
  et forment la syllabe d'elles-mêmes. Les consonnes qui claquent ensuite.

### La validation du tracé

Quatre vérifications, celles qu'une maîtresse corrige : le **départ**, le
**sens** de progression le long du modèle, la **couverture** du trait, et le
fait de **rester dessus**. Le trait affiché est bridé à la bande du modèle —
le même mécanisme que le « mode facile » du coloriage — mais ce qui est jugé,
ce sont les points bruts : on ne valide pas ce qu'on a corrigé pour elle.

Trois niveaux, qui montent tout seuls : modèle plein, puis pointillés, puis les
seules lignes du cahier.

### Le studio des sons

La synthèse vocale ne sait pas prononcer un phonème — on lui demande « b », elle
répond « bé ». Les sons isolés viennent donc d'une voix enregistrée dans
l'application, derrière le portail parental. Dix minutes un soir, et l'enfant
apprend à lire avec la voix de la maison. Elle s'enregistre aussi, et se
réécoute juste après le modèle.

Pour les mots entiers, en revanche, la synthèse vocale française de l'appareil
fait l'affaire.

## Ce qui vient ensuite

Coloriage par numéros, autocollants et tampons, rejeu accéléré du coloriage,
photo et dessin transformés en modèle, et les thèmes suivants.

## Structure

```
src/
  art/          les modèles, dessinés en SVG dans un repère 1000 x 1414
    shapes.ts   la boîte à outils de tracé (corne, oreille, nuage, fleur…)
    unicorns.ts les 10 pages du thème Licornes
  engine/
    floodFill.ts  remplissage par zone
    Editor.ts     calques, outils, historique, rendu
    storage.ts    IndexedDB
  components/   l'interface React
deploy/         configuration nginx et script de publication
```

### Ajouter un coloriage

Écrire une fonction qui renvoie `page([...])` dans `src/art/`, puis l'ajouter au
tableau du thème. **Toute forme doit être fermée** : un contour ouvert et le pot
de peinture fuit dans la page entière.

### Thèmes

Les thèmes sont volontairement génériques (licornes, animaux, océan, dinosaures,
super-héros originaux). Aucun personnage sous licence : une page de coloriage
reste une reproduction du personnage, même en noir et blanc.
