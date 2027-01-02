"use client";

import { askBrainAI } from "@/lib/brain/ai-engine";
import { type TaskPriority } from "@/components/TasksWidget";

export interface GeneratedTask {
  title: string;
  category: string;
  priority: TaskPriority;
  estimatedMinutes?: number;
}

export interface TaskSuggestionPack {
  id: string;
  title: string;
  description: string;
  icon: string;
  badge: string;
  gradient: string;
  tasks: GeneratedTask[];
}

export const PRESET_TASK_PACKS: TaskSuggestionPack[] = [
  {
    id: "dev-sprint",
    title: "Sprint Dev & Déploiement",
    description: "Cycle complet de dev, tests, lint et déploiement Cloudflare",
    icon: "code",
    badge: "DEV & CLOUD",
    gradient: "",
    tasks: [
      { title: "Vérifier le statut git et les modifications en cours", category: "Dev", priority: "high", estimatedMinutes: 10 },
      { title: "Lancer les tests de build Next.js et TypeScript (0 erreur)", category: "Dev", priority: "urgent", estimatedMinutes: 15 },
      { title: "Mettre à jour le changelog et incrémenter la version", category: "Release", priority: "medium", estimatedMinutes: 5 },
      { title: "Déployer sur Cloudflare Pages et vérifier la santé de l'API", category: "Cloud", priority: "high", estimatedMinutes: 10 },
    ],
  },
  {
    id: "focus-productivity",
    title: "Session Deep Work & Focus",
    description: "Bloc de concentration intense sans distraction pour avancer sur l'essentiel",
    icon: "zap",
    badge: "FOCUS",
    gradient: "",
    tasks: [
      { title: "Définir l'unique objectif prioritaire du bloc", category: "Focus", priority: "urgent", estimatedMinutes: 5 },
      { title: "Activer le mode Zen et couper les notifications", category: "Organisation", priority: "medium", estimatedMinutes: 2 },
      { title: "Sprint de 45 minutes de travail ininterrompu", category: "Travail", priority: "high", estimatedMinutes: 45 },
      { title: "Bilan rapide et pause café de 5 minutes", category: "Bien-être", priority: "low", estimatedMinutes: 5 },
    ],
  },
  {
    id: "ui-polish",
    title: "Refonte & Polish UI 2026",
    description: "Amélioration des animations, contrastes et composants Obsidian Glass",
    icon: "sparkles",
    badge: "DESIGN",
    gradient: "",
    tasks: [
      { title: "Auditer les contrastes et les flous de fond backdrop-blur", category: "Design", priority: "medium", estimatedMinutes: 20 },
      { title: "Affiner les micro-animations d'entrée et sortie Framer Motion", category: "Design", priority: "high", estimatedMinutes: 25 },
      { title: "Tester la réactivité mobile et les safe areas", category: "UX", priority: "high", estimatedMinutes: 15 },
    ],
  },
  {
    id: "security-audit",
    title: "Audit Sécurité & Secrets",
    description: "Revue des variables d'environnement, clés API et règles CORS",
    icon: "shield",
    badge: "SÉCURITÉ",
    gradient: "",
    tasks: [
      { title: "Vérifier que toutes les clés API sont masquées en Secret", category: "Sécurité", priority: "urgent", estimatedMinutes: 10 },
      { title: "Vérifier l'absence de tokens hardcodés dans le code source", category: "Sécurité", priority: "high", estimatedMinutes: 15 },
      { title: "Tester les fallbacks IA et la résistance aux coupures réseau", category: "Architecture", priority: "medium", estimatedMinutes: 20 },
    ],
  },
];

export async function generateAITasks(prompt: string): Promise<GeneratedTask[]> {
  if (!prompt.trim()) return [];
  const { content } = await askBrainAI({
    systemPrompt: `Tu prépares des listes de tâches. Réponds uniquement avec un tableau JSON de 3 à 5 objets, sans texte autour : [{"title":"tâche concrète","priority":"urgent|high|medium|low","estimatedMinutes":15}]`,
    messages: [{ role: "user", content: prompt }],
  });
  const list = /\[[\s\S]*\]/.exec(content);
  const parsed: unknown = list ? JSON.parse(list[0]) : null;
  if (!Array.isArray(parsed)) throw new Error("invalid_plan");
  const tasks = parsed
    .filter((item) => item && typeof item.title === "string" && item.title.trim())
    .slice(0, 8)
    .map((item) => ({
      title: item.title.trim(),
      category: "",
      priority: ["urgent", "high", "medium", "low"].includes(item.priority) ? item.priority : "medium",
      estimatedMinutes: Number(item.estimatedMinutes) || undefined,
    }));
  if (!tasks.length) throw new Error("invalid_plan");
  return tasks;
}
