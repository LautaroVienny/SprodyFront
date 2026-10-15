import Image from "next/image";

const deportes = [
  { src: "/img/deporte-futbol.svg", label: "Fútbol" },
  { src: "/img/deporte-basquet.svg", label: "Básquet" },
  { src: "/img/deporte-tenis.svg", label: "Tenis" },
  { src: "/img/deporte-padel.svg", label: "Pádel" },
];

export default function SportsStrip() {
  return (
    <section className="sports dark" aria-label="Deportes disponibles">
      <ul className="wrap sports-list">
        {deportes.map((d) => (
          <li key={d.label}>
            <Image src={d.src} alt="" width={68} height={68} />
            <span>{d.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
