import { Music, Disc, Play } from "@/components/icons/ph";
import { tx } from "@/lib/tx";
import Step from "./Step";

export default function Screen2Music() {
  return (
    <Step
      title={tx("Mets de la musique")}
      text={tx("Entre dans un salon vocal, lance un titre : le panneau arrive avec tous les boutons.")}
      rows={[
        { icon: Play, title: tx("Lancer un titre"), text: tx("Un nom, un lien ou une playlist."), command: "/play" },
        { icon: Disc, title: tx("Le lecteur"), text: tx("File, mélange, favoris et statistiques du serveur."), command: "/music" },
        { icon: Music, title: tx("Tes écoutes"), text: tx("Relie ton compte Last.fm pour les afficher."), command: "/lastfm" },
      ]}
    />
  );
}
