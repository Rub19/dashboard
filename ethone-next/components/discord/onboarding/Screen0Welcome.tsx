import { Shield, Music, Users } from "@/components/icons/ph";
import { tx } from "@/lib/tx";
import Step from "./Step";

export default function Screen0Welcome() {
  return (
    <Step
      title={tx("Bienvenue dans la console")}
      text={tx("Tu règles ici tout ce que fait Etho sur ton serveur. Rien ne s’allume sans toi.")}
      rows={[
        { icon: Shield, title: tx("Protection"), text: tx("Anti-raid, automod et journal de ce qui a été bloqué.") },
        { icon: Music, title: tx("Musique"), text: tx("Un lecteur avec file, paroles en direct et duels de titres.") },
        { icon: Users, title: tx("Communauté"), text: tx("Tickets, niveaux, giveaways, sondages et accueil.") },
      ]}
    />
  );
}
