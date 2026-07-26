import { SafetyMap } from "@/components/SafetyMap";

export default function Home() {
  return (
    <main className="app-shell">
      <section className="map-workspace" aria-label="Ireland safety map">
        <SafetyMap />
      </section>
    </main>
  );
}
