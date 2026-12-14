import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/auth";
import { Login } from "@/components/admin/login";
import { Brand } from "@/components/brand";
import { ThemeButton } from "@/components/theme";
export default async function Page() {
  if (await currentAdmin()) redirect("/admin");
  return (
    <main className="login-screen">
      <div className="login-nav">
        <Brand />
        <ThemeButton />
      </div>
      <Login />
    </main>
  );
}
