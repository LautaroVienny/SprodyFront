import Image from "next/image";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="site-footer dark">
      <div className="wrap footer-inner">
        <Image src="/img/logo-sprody.svg" alt="Sprody" width={112} height={31} />
        <p>Tu prode deportivo · Proyectos de desarrollo 2026 · Grupo 2</p>
        <Link href="/login">Iniciar sesión</Link>
      </div>
    </footer>
  );
}
