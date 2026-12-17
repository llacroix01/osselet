// Tous les textes de l'histoire, dans l'ordre où on les rencontre.
// On peut changer les phrases librement ; les noms à gauche des « : » servent au code.
//
//   [qui, 'texte']                     une réplique (`qui` : voir `noms`, ou 'narrator' pour le récit)
//   [[qui, '…'], [qui, '…']]           plusieurs répliques à la suite
//   { qui, texte, reponses: { … } }    une question et ses réponses
//   (nom) => …${nom}…                  un texte qui dépend de la partie

export const noms = {
  toi: 'Toi',
  inconnu: 'Personne', // si l'on refuse de donner son nom
  sacristain: 'Le Sacristain',
  mousse: 'Le Mousse',
  elie: 'Élie',
  diseuse: 'La Diseuse',
  odile: 'Odile',
  borgne: 'Le Vieux Borgne',
  gaspard: 'Gaspard',
  // Le nom à deviner. Ses lettres sont cachées à la fin des nuits 1, 2 et 3 (A,U,G · U,S · T,I,N) :
  // si tu le changes, change aussi ces trois indices.
  augustin: 'Augustin',
};

// ---------- Écran-titre et reprise ----------

export const titre = {
  debut: 'Une chaise vous attend',
  nuits: ['1re nuit : Le Mousse', '2e nuit : La Diseuse', '3e nuit : Le Borgne', 'Dernière nuit : Le Sacristain'],
  fini: (vues, total) => `Rejouer une nuit · fins ${vues} sur ${total}`,
};

export const reprise = {
  qui: 'sacristain',
  texte: 'Votre chaise est encore tiède. Façon de parler.',
  reponses: { resume: 'Reprendre la nuit', restart: 'Repartir du début' },
};

const nuitsARejouer = { intro: 'Le Mousse', seerIntro: 'La Diseuse', eyeIntro: 'Le Borgne', lastIntro: 'Le Sacristain' };
export const rejouer = {
  normal: { qui: 'sacristain', texte: 'Vous revoilà. On revient toujours. Quelle nuit voulez-vous rejouer ?', reponses: nuitsARejouer },
  sacristainParti: {
    qui: 'sacristain',
    texte: 'La chaise d’en face est vide. La voix, elle, a ses habitudes. Quelle nuit voulez-vous rejouer ?',
    reponses: nuitsARejouer,
  },
};

// ---------- Pendant tous les duels ----------

export const commun = {
  champNom: 'Ton nom',
  plaqueRicoche: ['narrator', 'Le coup ricoche sur la plaque. Tes dés tiennent bon.'],

  // Un texte par os arraché, dans l'ordre
  sacrifices: [
    ['narrator', 'Ton doigt vient sans effort, comme une racine dans la terre molle. Pas une goutte de sang.'],
    ['narrator', 'La peau de ta mâchoire s’en va avec l’os. Tu ne sens rien. Personne ne fait de remarque.'],
    ['narrator', 'Tu passes la main sur ton visage. Il n’y a plus de visage.'],
  ],

  carteBlanche: {
    qui: 'narrator',
    texte: 'La carte est blanche. Qu’est-ce que le dé doit y lire ?',
    reponses: { face1: 'Un as', face2: 'Un deux', face3: 'Un trois', face4: 'Un quatre', face5: 'Un cinq', face6: 'Un six', none: 'La garder' },
  },

  tombe: 'Il creusa toutes les tombes.\nCelle-ci l’attendait.',
};

// ---------- Nuit 1 : Le Mousse ----------

export const nuit1 = {
  accueil: [
    ['sacristain', 'Vous êtes en retard. Asseyez-vous.'],
    ['sacristain', 'Enfin… restez assis.'],
  ],
  retour: (nom) => ['sacristain', `Encore vous, ${nom}. Vous tremblez moins, cette nuit.`],
  retourPlaqueGardee: ['sacristain', 'Et vous avez gardé la plaque. Il ne manque plus à ce nom que quelqu’un pour le porter.'],
  retourNomRendu: ['sacristain', 'Le petit ? Vous lui aviez rendu son nom, c’est vrai. Il l’a déjà reperdu. Ils perdent tout.'],

  demandeNom: 'Je tiens un registre. Votre nom, je vous prie.',
  nomInscrit: (nom) => [
    ['sacristain', `${nom}. Bien. C’est bien ce que j’avais.`],
    ['narrator', 'Il referme le registre avant que tu puisses lire la page.'],
  ],
  regles: [
    ['sacristain', 'Les règles sont simples. Un dé, trois colonnes. Vous posez, on compte.'],
    ['sacristain', 'Deux dés semblables dans une colonne, et ils se multiplient. Trois, encore mieux.'],
    ['sacristain', 'La partie s’achève dès qu’une grille est pleine. Voilà. Je crois n’avoir rien oublié.'],
  ],

  bonsoir: ['mousse', 'Bonsoir. Pardon pour la flaque. C’est moi qui goutte.'],
  bonsoirRetour: ['mousse', 'Bonsoir. On s’est déjà vus ? J’ai l’impression d’avoir froid depuis hier.'],
  monNom: ['mousse', 'Dites… vous connaissez mon nom ? Je l’avais encore en montant à bord.'],
  monNomRetour: ['mousse', 'Dites… vous connaissez mon nom ?'],
  proposeOs: ['sacristain', 'Ce dé ne vous plaît pas ? Donnez un os, et vous le relancez. Vous en avez tant.'],
  indice: [
    ['mousse', 'Cette date, au pied de la pierre… Elle me donne froid.'],
    ['narrator', 'Trois. Un. Cinq. Les chiffres attendent d’être réunis dans une de tes colonnes.'],
  ],
  epitaphe: (chiffres) => ['narrator', `« …disparu en mer le 31·5. » ${chiffres}. Trois dés dans une même colonne, peu importe l’ordre ?`],

  desDetruits: ['mousse', 'Oh. Pardon. On ne vous l’avait pas dit ?'],
  sesDesDetruits: ['mousse', 'Mes dés… On ne vous avait rien dit non plus ?'],
  regleOubliee: ['sacristain', 'Un détail. Un dé posé détruit ses semblables dans la colonne d’en face. Je l’aurai oublié.'],

  tiroirOuvert: ['narrator', 'Sous ton cercueil à dés, quelque chose se déclenche. Un tiroir s’ouvre.'],
  tiroirCede: ['narrator', 'Un craquement. Le bois pourri du cercueil cède tout seul, et un tiroir tombe ouvert.'],
  plaque: [
    ['narrator', '« Élie, mousse. Douze ans. » Quelqu’un a gravé son nom, puis l’a caché.'],
    ['narrator', 'Tu glisses la plaque contre ta poitrine. Tant que tu la portes, un coup ricochera dessus.'],
  ],

  verdict: {
    win: ['sacristain', 'Vous gagnez. Profitez-en, cela ne change jamais rien.'],
    lose: ['sacristain', 'Perdu. La maison se sert.'],
    tie: ['sacristain', 'Égalité. Chacun garde ce qu’il lui reste.'],
  },
  revanche: ['mousse', 'Encore une ? Les chiffres, sur la pierre… Je crois qu’ils sont à moi.'],
  indiceRevanche: ['mousse', 'Trois, un, cinq. Ensemble, dans une de vos colonnes. Peu importe l’ordre. S’il vous plaît.'],

  avantChoix: ['mousse', 'Vous tenez quelque chose. Ça brille. C’est… c’est à quelqu’un ?'],
  choix: {
    qui: 'narrator',
    texte: 'La plaque est froide contre tes côtes.',
    reponses: { given: 'Lui rendre son nom', kept: 'Garder la plaque' },
  },
  nomRendu: [
    ['elie', 'Élie.'],
    ['elie', 'Élie ! Ma mère criait ça depuis le quai. Je l’entends encore.'],
    ['elie', 'Merci, monsieur. J’espère que quelqu’un vous rendra le vôtre.'],
  ],
  flaque: ['narrator', 'Il ne reste qu’une flaque d’eau de mer sur la chaise. Du doigt, il y a tracé trois lettres : A, U, G.'],
  plaqueGardee: [
    ['mousse', 'Ah. Non, bien sûr. Je me trompe souvent.'],
    ['narrator', 'Il regarde ses mains, comme si la réponse y avait été écrite, puis lavée.'],
  ],
  apresNomRendu: ['sacristain', 'Vous venez de me coûter un joueur. Il faudra bien le remplacer.'],
  apresPlaqueGardee: ['sacristain', 'Vous apprenez vite. Ici, on garde ce qu’on trouve.'],

  nettoyage: [
    ['sacristain', 'La bougie baisse. Laissez-moi nettoyer avant que vous partiez.'],
    ['narrator', 'Il passe sa manche sur la pierre, lentement, là où la poussière est la plus épaisse.'],
  ],
  fin: { qui: 'sacristain', texte: 'On recommence ?', reponses: { again: 'Reprendre place', leave: 'Se lever de table' } },
  seLever: ['sacristain', 'Vous lever ? Avec quelles jambes ?'],
};

// ---------- Nuit 2 : La Diseuse ----------

const UN_DE = ['', 'un as', 'un deux', 'un trois', 'un quatre', 'un cinq', 'un six'];
const RANGS = ['La première', 'La deuxième', 'La troisième', 'La quatrième'];
const majuscule = (texte) => texte[0].toUpperCase() + texte.slice(1);

export const nuit2 = {
  accueil: (nom) => ['sacristain', `Deuxième nuit, ${nom}. Vous voyez, on s’y fait.`],
  // Selon le nombre d'os laissés la première nuit (0 à 3)
  osNeufs: [
    ['sacristain', 'Vous avez encore tous vos os. Cela se remarque.'],
    ['sacristain', 'Un os neuf, à ce que je vois. L’ancien, je le garde.'],
    ['sacristain', 'Deux os neufs, à ce que je vois. Les anciens, je les garde.'],
    ['sacristain', 'Trois os neufs, à ce que je vois. Les anciens, je les garde.'],
  ],
  siPlaqueGardee: ['sacristain', 'Le petit cherche son nom sous les tables. Ce soir, je vous ai trouvé quelqu’un d’autre.'],
  siNomRendu: ['sacristain', 'La chaise du petit est encore mouillée. J’y ai fait asseoir quelqu’un d’autre.'],
  presentation: ['sacristain', 'Elle prétend tout savoir d’avance. Ne la contredisez pas, elle est susceptible.'],
  bonsoir: [
    ['diseuse', 'Je savais que vous viendriez.'],
    ['diseuse', 'Et je savais que vous ne répondriez rien.'],
  ],

  // Une annonce par carte ; `cartes` contient les quatre chiffres annoncés
  annonces: [
    (cartes) => ['diseuse', `Je retourne une carte. Je vois ${UN_DE[cartes[0]]}. Ce sera votre prochain dé.`],
    (cartes) => ['diseuse', `${majuscule(UN_DE[cartes[0]])}, comme promis. Ensuite, ${UN_DE[cartes[1]]}.`],
    (cartes) => ['diseuse', `Après cela, ${UN_DE[cartes[2]]}. C’est écrit, je ne fais que lire.`],
    (cartes) => ['diseuse', `Dernière carte : ${UN_DE[cartes[3]]}. Au-delà, je ne vois plus rien. C’est étrange.`],
  ],
  enigme: [
    ['narrator', 'Quatre cartes. Sous la dernière, une phrase grattée à l’ongle : « Trois vérités ouvrent, un mensonge ferme. »'],
    ['narrator', 'Une annonce ne s’est pas réalisée. Quand tu sauras laquelle, touche les cartes ou appuie sur T.'],
  ],
  tropTot: ['narrator', 'Chaque carte annonce ton prochain dé. Regarde bien ce qui tombe.'],
  relance: ['diseuse', 'Relancez, relancez. Mes cartes parlaient du premier jet.'],

  // Les réponses « La première : 4 », etc. s'ajoutent à ces deux questions
  carteReponse: (rang, chiffre) => `${RANGS[rang]} : ${chiffre}`,
  accuser: { qui: 'narrator', texte: '« Trois vérités ouvrent, un mensonge ferme. » Quelle carte a menti ?', reponses: { none: 'Ne rien dire' } },
  derniereChance: { qui: 'diseuse', texte: 'Une de mes cartes a menti. Je l’ai senti passer. Vous avez vu laquelle ?', reponses: {} },
  accuserJuste: ['diseuse', 'Non. Non, je… Je ne me trompe jamais.'],
  accuserFaux: ['diseuse', 'Celle-là disait vrai. Pour l’insulte, vous me devez un os.'],
  chanceJuste: ['diseuse', 'Oui. Celle-là. J’espérais que vous diriez une autre.'],
  chanceFausse: (rang) => ['diseuse', `Non. ${RANGS[rang]}. Vous ne regardiez pas. Donnez-moi un os, que je me souvienne de vous.`],

  tiroirTrouve: ['narrator', 'Les trois autres cartes s’emboîtent dans le bois. Un second tiroir s’ouvre, sans bruit.'],
  tiroirDonne: ['narrator', 'Elle retire la carte fausse. Sous les trois autres, le bois s’enfonce, et un second tiroir s’ouvre.'],
  page: [
    ['narrator', 'Une page arrachée au registre. Ton nom y est. Inscrit le\u00a02\u00a0novembre. Mort\u00a0le\u00a03.'],
    ['narrator', 'Il t’a inscrit la veille.'],
    ['narrator', 'La dernière lettre de ton nom a pâli. Elle était bien noire, pourtant, quand tu l’as donnée.'],
  ],

  verdict: {
    win: ['sacristain', 'Vous gagnez. Elle l’avait prédit, dira-t-elle.'],
    lose: ['sacristain', 'Perdu. Elle l’avait prédit. Moi aussi.'],
    tie: ['sacristain', 'Égalité. Voilà qui n’arrange les cartes de personne.'],
  },

  avantChoix: [
    ['diseuse', 'Vous avez lu quelque chose. Cela ne figurait pas dans mes cartes.'],
    ['narrator', 'Au verso de la page : « Odile, diseuse. Morte dans son sommeil, la nuit où elle s’était promis cent ans. »'],
    ['narrator', 'Elle ne voit pas l’avenir. Elle se souvient. Cette partie, elle l’a déjà jouée. Toi aussi.'],
  ],
  choix: {
    qui: 'diseuse',
    texte: 'Alors ? C’est une bonne nouvelle ?',
    reponses: { told: 'Lui dire la vérité', silent: 'La laisser croire' },
  },
  verite: [
    ['odile', 'Dans mon sommeil.'],
    ['odile', 'Cent ans… Alors la carte fausse, c’était la mienne.'],
    ['odile', 'Merci. C’est reposant, de ne pas savoir ce qui vient.'],
  ],
  cartesBlanches: ['narrator', 'Ses cartes sont restées sur la table. Toutes blanches, sauf deux : un U, un S.'],
  mensonge: [
    ['diseuse', 'J’en étais sûre. Encore cent ans, au moins.'],
    ['diseuse', 'Tenez, prenez celle-ci. Le jour où un dé vous trahira, montrez-la-lui.'],
    ['narrator', 'Elle te glisse une carte blanche. Elle sourit comme quelqu’un qui a tout son temps.'],
  ],

  apresVerite: ['sacristain', 'Encore une chaise vide. Vous avez la main lourde, avec la vérité.'],
  apresMensonge: ['sacristain', 'Vous lui avez menti. Gentiment. C’est ainsi que j’ai commencé.'],
  pageManquante: ['sacristain', 'Il manque une page à mon registre. Ce n’est rien. Reprenons.'],
  demandeNom: 'Votre nom, je vous prie.',
  memeNom: (nom) => ['sacristain', `${nom}. Vous en jureriez ? La pierre, elle, hésite.`],
  autreNom: ['sacristain', 'Ce n’est pas ce que vous disiez la première nuit. Vous voyez. Cela commence.'],
  uneLettre: ['sacristain', 'Une seule lettre. Vous ne remarquerez même pas.'],
  fin: {
    qui: 'sacristain',
    texte: 'Demain, vous jouerez contre le Borgne. Il dit qu’il vous a déjà porté.',
    reponses: { again: 'Attendre demain', leave: 'Se lever de table' },
  },
  seLever: ['sacristain', 'Encore ? Vos jambes, je vous l’ai dit, c’est une affaire classée.'],
};

// ---------- Nuit 3 : Le Vieux Borgne ----------

const lecon = { learn: 'Apprendre à tricher', refuse: 'Garder toutes ses lettres' };

export const nuit3 = {
  accueil: (nom) => ['sacristain', `Troisième nuit, ${nom}. C’est bien ainsi que cela s’écrit, maintenant ?`],
  siVerite: ['sacristain', 'La Diseuse ne reviendra pas. Elle dort, paraît-il. Pour de bon.'],
  siMensonge: ['sacristain', 'La Diseuse vous salue. Elle se voit un avenir radieux.'],
  presentation: ['sacristain', 'Voici le Borgne. Surveillez sa grille, pas ses mains. Je ne vous ai rien dit.'],
  bonsoir: [
    ['borgne', 'Tiens. Vous avez meilleure mine que la dernière fois.'],
    ['borgne', 'Il faut dire que la dernière fois, vous étiez dans une boîte.'],
  ],
  rappelCarte: ['narrator', 'La carte blanche est dans ta manche. Touche B pour la montrer à un dé. Une seule fois.'],

  triche: ['narrator', 'La bougie a vacillé. Sur la grille du Borgne, un dé n’est plus tout à fait le même.'],
  pasDeTriche: ['narrator', 'La bougie a vacillé. Le Borgne retire sa main de la grille, l’air déçu.'],
  explication: ['narrator', 'Touche D pour le dénoncer, avant de poser ton dé. Mais tous les courants d’air ne sont pas coupables.'],
  denoncer: {
    qui: 'narrator',
    texte: 'Sur la grille du Borgne, quelle colonne a changé dans le noir ?',
    reponses: { col0: 'La gauche', col1: 'Le milieu', col2: 'La droite', none: 'Ne rien dire' },
  },
  pris: ['borgne', 'Ah. Vous avez encore l’œil, vous. Bon. Je retire ce dé.'],
  prisEncore: ['borgne', 'Encore ? On ne peut plus mourir tranquille.'],
  accuserFaux: ['borgne', 'Moi, tricher ? À mon âge ? Ça vous fera un os, pour la réputation.'],
  unSeulOeil: ['borgne', 'Avec un seul œil, on apprend à regarder quand les autres clignent.'],

  leconSiPris: {
    qui: 'borgne',
    texte: 'Personne ne me voit faire, d’habitude. Je vous montre le geste ? Il vous en coûtera une lettre.',
    reponses: lecon,
  },
  leconSiHonnete: {
    qui: 'borgne',
    texte: 'Vous jouez franc jeu. C’est triste à voir. Je vous montre comment on fait ? Il vous en coûtera une lettre.',
    reponses: lecon,
  },
  leconRefusee: ['borgne', 'Honnête, en plus. Ça ne vous a pas réussi.'],
  leconApprise: [
    ['borgne', 'Un coup d’ongle, et le dé monte d’une face. Le six redevient un as. Deux fois par partie, sinon ça se voit.'],
    ['narrator', 'Touche C pour pousser ton dé. Quelque part, sur une pierre, une lettre de plus vient de pâlir.'],
  ],

  verdict: {
    win: ['sacristain', 'Vous battez un tricheur. Je me demande ce que cela fait de vous.'],
    lose: ['sacristain', 'Perdu. Je vous avais dit de surveiller sa grille. Ou peut-être pas.'],
    tie: ['sacristain', 'Égalité. Avec ses méthodes, c’est presque une victoire.'],
  },

  aveu: [
    ['borgne', 'C’est moi qui vous ai porté. Le Mousse, la Diseuse, vous. Je porte, je ne pose pas de questions.'],
    ['borgne', 'Le trou, c’est vous qui l’aviez creusé. La veille. On vous avait dit que c’était pour un autre.'],
  ],
  piece: [
    ['narrator', 'Il pose une pièce sur la table. D’un côté, un chapeau plat, et rien dessous.'],
    ['borgne', 'Payé d’avance, et par lui. Avant vous, le fossoyeur, c’était le Sacristain.'],
    ['borgne', 'Il ne peut se lever que si un autre prend sa chaise. Et pour rester assis là, il faut avoir oublié son nom.'],
    ['borgne', 'Le sien, il le cherche encore. C’est pour ça qu’il ramasse ceux des autres.'],
  ],
  choix: {
    qui: 'borgne',
    texte: 'Voilà. Vous savez tout. Qu’est-ce que vous faites de moi ?',
    reponses: { forgiven: 'Lui pardonner', taken: 'Lui prendre son œil de verre' },
  },
  pardon: [
    ['gaspard', 'Ah.'],
    ['gaspard', 'Gaspard. C’est ce que ma femme criait, quand je rentrais tard. Je l’avais rangé quelque part.'],
    ['gaspard', 'Je vais rentrer. Je suis très en retard.'],
  ],
  pieceLaissee: ['narrator', 'Il a laissé la pièce. Au revers, trois lettres grattées au couteau : T, I, N.'],
  oeilPris: [
    ['borgne', 'Prenez. Je n’ai jamais aimé ce qu’il montrait.'],
    ['narrator', 'L’œil de verre roule dans ta main. Au fond, un dé tourne lentement : le prochain.'],
    ['narrator', 'Le Borgne te cherche du visage, un peu trop à gauche.'],
  ],

  apresPardon: ['sacristain', 'Vous pardonnez à celui qui vous a porté. Et à celui qui a creusé, vous pardonnez aussi ?'],
  apresOeilPris: ['sacristain', 'Un œil. Vous commencez à vous équiper. C’est bon signe.'],
  tropParle: ['sacristain', 'Il a trop parlé, je suppose. Tant mieux. Cela m’évite d’expliquer.'],
  fin: {
    qui: 'sacristain',
    texte: 'Je n’ai plus personne à vous présenter. Demain, c’est moi qui jouerai.',
    reponses: { again: 'L’attendre ici', leave: 'Se lever de table' },
  },
  seLever: ['sacristain', 'Nous sommes deux à essayer.'],
};

// ---------- Nuit 4 : Le Sacristain ----------

export const nuit4 = {
  accueil: (nom) => ['sacristain', `Dernière nuit, ${nom}. Personne d’autre ne viendra.`],
  osDonnes: (n) => ['narrator', n === 0
    ? 'Il cherche des os dans ses manches. Il n’en trouve aucun. Tu ne lui en as jamais laissé.'
    : n === 1
      ? 'Il pose un os sur la table. C’est le tien. Il jouera avec.'
      : `Il pose ${n} os sur la table, un par un. Ce sont les tiens. Il jouera avec.`],
  regles: [
    ['sacristain', 'Les règles n’ont pas changé. À un détail près, que je n’oublierai pas, cette fois.'],
    ['sacristain', 'Quand je détruis vos dés, une lettre s’en va. Quand il n’y en a plus, la chaise est à vous.'],
  ],
  // Confidences pendant le duel, aux tours 2, 4 et 6
  confidence1: ['sacristain', 'J’ai creusé ici trente ans, avant vous. On ne remarque pas le fossoyeur. C’est une sorte d’entraînement.'],
  confidence2: ['sacristain', 'Puis on m’a fait asseoir. J’ai attendu qu’on m’appelle. Personne ne savait plus comment.'],
  confidence3: ['sacristain', 'Mon nom ? J’ai fouillé chaque page du registre. Les morts en ont peut-être gardé des morceaux. Ils ne me disent rien, à moi.'],
  lettrePerdue: ['sacristain', 'Une de moins. Vous sentez comme c’est plus léger ?'],
  verdict: {
    win: ['sacristain', 'Vous gagnez. Je ne sais pas quoi dire. Cela n’est jamais arrivé.'],
    lose: ['sacristain', 'C’est fini. Vous voyez, cela ne fait pas mal.'],
    tie: ['sacristain', 'Égalité. Alors nous sommes deux, sur cette chaise.'],
  },
  defaite: {
    qui: 'sacristain',
    texte: 'Le manteau est à votre taille. Ou bien nous rejouons. J’ai le temps.',
    reponses: { retry: 'Rejouer', accept: 'Prendre le manteau' },
  },

  registre: [
    ['narrator', 'Il ouvre le registre à la dernière page. Elle est blanche. Il te tend la plume.'],
    ['sacristain', 'Une formalité. Cette page ferme le livre, et je ne sais pas qui y inscrire.'],
  ],
  demandeNom: 'Un nom, je vous prie.',
  nomInconnu: (nom) => ['sacristain', `« ${nom} ». Non. Cela ne me dit rien. Et à vous ?`],
  aucunNom: ['sacristain', 'Rien ? C’est ce que j’aurais écrit aussi.'],
};

// ---------- Les trois fins ----------

export const fins = {
  titres: { coat: 'Le manteau', candle: 'La bougie', name: 'Le nom' },
  // restantes : fins pas encore vues ; nomTrouve : la fin « Le nom » l'a été
  bilan: (titreFin, restantes, nomTrouve) => ({
    qui: 'narrator',
    texte: `Fin : ${titreFin}. ${restantes ? `Il en reste ${restantes} à découvrir.` : 'Tu les as toutes vues.'}${
      nomTrouve ? '' : ' Quelque part, un nom attend encore qu’on le prononce.'}`,
    reponses: { quit: 'Quitter la table' },
  }),

  manteau: {
    objets: { plaque: 'la plaque du petit', carte: 'la carte de la Diseuse', oeil: 'l’œil du Borgne' },
    accepte: ['sacristain', 'Bien. Levez les bras. Voilà.'],
    toutGarde: (objets) => ['sacristain', `Vous avez gardé ${objets.slice(0, -1).join(', ')} et ${objets.at(-1)}. Il ne vous manquait que le manteau.`],
    enfile: ['narrator', 'Il pose le manteau sur tes épaules. Il ne pèse rien. Dessous, le Sacristain n’est déjà plus là.'],
    quelquun: ['narrator', 'Une bougie neuve. Quelqu’un s’assied en face, de la terre plein les bottes. Il a l’air perdu.'],
    parler: {
      qui: 'narrator',
      texte: 'Il attend que tu parles. Les mots viennent tout seuls.',
      reponses: { late: '« Vous êtes en retard. Asseyez-vous. »' },
    },
    reparler: { qui: 'narrator', texte: 'Il regarde sa chaise. Il est déjà dessus.', reponses: { sit: '« Enfin… restez assis. »' } },
    tombe: 'Il tient le registre.\nIl ne manque personne.',
  },

  bougie: {
    trace: ['narrator', 'Ton nom n’est plus qu’une trace. Puis quelqu’un tire une chaise.'],
    elie: ['elie', 'Il m’a rendu mon nom. Je peux bien lui rendre le sien.'],
    odile: ['odile', 'Je n’ai pas eu besoin des cartes. Celui-là, je m’en souviens.'],
    gaspard: ['gaspard', 'Je l’ai lu sur la boîte, en la portant. On n’oublie pas ce qu’on porte.'],
    appel: (nom) => `${nom}.`,
    adieu: [
      ['sacristain', 'On vous a appelé. Alors c’est ainsi que l’on fait.'],
      ['sacristain', 'Soufflez la bougie en partant. Moi, je garde la chaise au chaud.'],
    ],
    souffler: { qui: 'narrator', texte: 'La flamme tremble. Tu sens tes jambes.', reponses: { blow: 'Souffler la bougie' } },
    tombe: 'On l’a appelé.\nIl s’est levé.',
  },

  nom: {
    lecture: [
      ['narrator', 'La plume gratte. Il lit. Pour la première fois, ses mains tremblent.'],
      ['sacristain', 'Où avez-vous trouvé cela ?'],
    ],
    souvenir: [
      ['augustin', 'Augustin.'],
      ['augustin', 'On m’appelait ainsi pour le dîner. Il faisait encore jour.'],
      ['augustin', 'Je vous ai volé une nuit, et vous me rendez ça. Pardon. Je crois que je vais me lever, maintenant.'],
    ],
    depart: [
      ['narrator', 'Sa chaise est vide. Il a laissé les clés, le registre ouvert, et tous les noms dedans. Le tien est entier.'],
      ['narrator', 'Il n’y a plus personne pour te dire de rester assis.'],
    ],
    tombe: 'Il attendait\nqu’on l’appelle.',
  },
};

// ---------- Les trophées ----------
// `indice` s'affiche tant que le trophée n'est pas gagné : ne rien y dévoiler
export const trophees = {
  gagne: 'Trophée gagné',
  inconnu: '???',
  compte: (gagnes, total) => `${gagnes} sur ${total}`,

  coat: { titre: 'Le manteau', texte: 'Tu as pris sa place à table.', indice: 'Pour qui ne rend jamais rien.' },
  candle: { titre: 'La bougie', texte: 'On t’a appelé. Tu t’es levé.', indice: 'Pour qui rend à chacun ce qui lui manque.' },
  name: { titre: 'Le nom', texte: 'Tu lui as rendu le sien.', indice: 'Pour qui sait lire ce que les morts ont laissé.' },
};
