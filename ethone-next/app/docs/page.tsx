import DocumentationView from "@/components/docs/DocumentationView";

export const metadata = {
  title: "Documentation — Etho",
  description:
    "Guides pas à pas, gestes d'urgence en cas de raid, toutes les commandes et les 50 protections d'Etho, le bot Discord gratuit.",
  openGraph: {
    title: "Documentation — Etho",
    description:
      "Guides pas à pas, gestes d'urgence en cas de raid, toutes les commandes et les 50 protections d'Etho, le bot Discord gratuit.",
  },
};

export default function DocsPage() {
  return <DocumentationView />;
}
