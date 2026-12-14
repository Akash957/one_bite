import Image from "next/image";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/auth";
import { Login } from "@/components/admin/login";
import { Brand } from "@/components/brand";
import { ThemeButton } from "@/components/theme";

export default async function Page() {
  if (await currentAdmin()) redirect("/admin");
  return (
    <main className="login-screen">
      <div className="login-bg" aria-hidden="true">
        <Image
          src="/images/staff-signin.webp"
          alt=""
          width={1672}
          height={941}
          preload
          fetchPriority="high"
          sizes="100vw"
        />
      </div>
      <div className="login-shade" aria-hidden="true" />
      <header className="login-nav">
        <Brand />
        <ThemeButton />
      </header>
      <div className="login-stage">
        <Login />
      </div>
      <footer className="login-footer">
        <span>One Bite · Staff portal</span>
        <span>Amnour, Chapra · Bihar</span>
      </footer>
    </main>
  );
}
