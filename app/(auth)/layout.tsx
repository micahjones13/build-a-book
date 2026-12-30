export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <div className="px-5 py-12"><div className="toy-box mx-auto max-w-md p-8">{children}</div></div>;
}
