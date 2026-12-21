import SignInForm from "@/components/SignInForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in — TerraLens" };

export default function SignInPage() {
  return (
    <div className="mx-auto max-w-md pt-16">
      <h1 className="text-3xl font-bold text-white">Sign in</h1>
      <p className="mt-2 text-white/60">
        Email + magic code. New accounts get <strong className="text-cyan-300">1,000 free credits</strong>{" "}
        every month.
      </p>
      <div className="mt-6">
        <SignInForm />
      </div>
    </div>
  );
}
