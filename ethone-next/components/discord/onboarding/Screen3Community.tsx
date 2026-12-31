import { Tag, Users, ShieldCheck } from "@/components/icons/ph";
import { tx } from "@/lib/tx";
import Step from "./Step";

export default function Screen3Community() {
  return (
    <Step
      title={tx("Fais vivre le serveur")}
      text={tx("Allume seulement les modules qui te servent. Tu peux tout changer plus tard.")}
      rows={[
        { icon: Users, title: tx("Compteurs"), text: tx("Des salons vocaux qui affichent le nombre de membres."), command: "/serverstats" },
        { icon: Tag, title: tx("Réponses rapides"), text: tx("Tes messages types, prêts à être rappelés."), command: "/tag" },
        { icon: ShieldCheck, title: tx("Modules"), text: tx("La liste complète, à allumer ou éteindre."), command: "/module" },
      ]}
    />
  );
}
