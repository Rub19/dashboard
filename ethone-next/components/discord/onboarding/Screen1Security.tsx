import { ShieldCheck, Lock, AlertTriangle } from "@/components/icons/ph";
import { tx } from "@/lib/tx";
import Step from "./Step";

export default function Screen1Security() {
  return (
    <Step
      title={tx("Protège ton serveur")}
      text={tx("Commence par là : place le rôle d’Etho tout en haut, puis choisis tes protections.")}
      rows={[
        { icon: ShieldCheck, title: tx("Protections"), text: tx("Chaque règle a sa propre sanction et sa liste d’exceptions."), command: "/protection" },
        { icon: Lock, title: tx("Rôles sensibles"), text: tx("Les rôles que personne ne peut donner sans autorisation.") },
        { icon: AlertTriangle, title: tx("Attaque en cours"), text: tx("Ferme les salons le temps de reprendre la main."), command: "/antiraid" },
      ]}
    />
  );
}
