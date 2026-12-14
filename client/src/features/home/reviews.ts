// Les avis Google du magasin, choisis à la main (14/12) : gratuit, sans API. Le texte se colle tel quel depuis la
// fiche, sans rien réécrire ; un avis sans texte ne s'affiche pas. Retirer un avis si son auteur le demande.
export type Review = { author: string; date?: string; text: string };

// La note et le nombre d'avis relevés le 14/12/2026 : à mettre à jour de temps en temps.
export const GOOGLE_RATING = {
  score: "5,0",
  count: 503,
  url: "https://www.google.com/maps/place/DropZone/@36.7289484,3.0731358,17z/data=!4m8!3m7!1s0x128fadbb7a250a83:0x527242fa64f1f469!8m2!3d36.7289484!4d3.0731358!9m1!1b1",
};

// Toutes les cartes sont à cinq étoiles : ne coller que des avis qui le sont.
export const REVIEWS: Review[] = [
  {
    author: "Celina Dean",
    date: "décembre 2026",
    text: "Franchement  je ne vous mens pas l’équipe est adorable  très accueillante et toujours prête à aider ❤️ Leurs produits sont de très bonne qualité machaAllah ! Même lorsqu’on ne sait pas quoi choisir  ils nous conseillent et nous accompagnent avec beaucoup de gentillesse et Je suis vraiment heureuse d’être devenue une cliente fidèle chez eux Je ne changerai jamais de magasin ! Que Dieu bénisse votre commerce et vous accorde encore plus de réussite 🤍❤️ merci.",
  },
  {
    author: "amir djellas",
    date: "août 2026",
    text: "Excellent magasin ! Très large choix de smartphones, ordinateurs, tablettes et accessoires des plus grandes marques. Les produits sont de qualité, les prix sont compétitifs et le personnel est accueillant, professionnel et toujours disponible pour donner de bons conseils. Le magasin est moderne, bien organisé et agréable à visiter.\nJe recommande vivement à toute personne recherchant du matériel électronique fiable avec un excellent service. Une adresse incontournable à Alger.",
  },
  {
    author: "Chalabi Bouchra",
    date: "novembre 2026",
    text: "A salam alikoum\nJe tiens à adresser mes sincères remerciements à toute l’équipe pour son accueil chaleureux son traitement exemplaire et son professionnalisme j’ai été ravie de mon expérience avec vous et j’ai particulièrement apprécié votre respect votre gentillesse et la qualité de votre service merci pour votre sérieux et l’attention que vous accordez à vos clients je vous souhaite beaucoup de succès et de réussite bonne continuation et beraka allaho fikem ❤️❤️❤️",
  },
  {
    author: "Rayan Mechrouk",
    date: "novembre 2026",
    text: "Très bonne expérience ! Accueil chaleureux, service de qualité et magasin sérieux. Merci à Anas pour ses conseils et son professionnalisme. Très satisfait de mon achat, je recommande vivement !",
  },
  {
    author: "Amira Hattab",
    text: "It’s rare to find a team that combines technical expertise, honesty, and outstanding customer service so naturally. A special thank you to the entire team at DropZone for the excellent experience. I highly recommend them without hesitation. Keep up the amazing work! ❤️",
  },
  {
    author: "Rania Djedi Ben Abda",
    text: "I was completely lost at first, and the staff helped me by explaining every single detail. They truly master their field and generously share their knowledge without holding back. It’s clear their main goal is customer satisfaction rather than just making a sale. Amazing customer service, very polite, respectful, and completely trustworthy. Highly recommended ✨\nbaraka allho fikom 🤍🫶🏻",
  },
];

export const publishedReviews = (reviews: Review[]) => reviews.filter((review) => review.text.trim() !== "");
