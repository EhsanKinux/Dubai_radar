import { cn } from "@/shared/lib/utils";

/**
 * Stylised Dubai skyline silhouette: Emirates Towers, Burj Khalifa, Cayan
 * Tower and Burj Al Arab among generic blocks. Decorative only; colour comes
 * from `currentColor`.
 */
export function Skyline({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 400 140"
      preserveAspectRatio="xMidYMax meet"
      fill="currentColor"
      aria-hidden="true"
      className={cn("block w-full", className)}
      {...props}
    >
      <rect x="0" y="104" width="20" height="36" />
      <rect x="23" y="86" width="14" height="54" />
      <path d="M41 140V72l8-12 8 12v68z" />
      <rect x="61" y="94" width="18" height="46" />
      <rect x="83" y="78" width="12" height="62" />
      <path d="M99 140V62l12-18v96z" />
      <path d="M115 140V74l10-16v82z" />
      <rect x="130" y="98" width="20" height="42" />
      <rect x="155" y="88" width="14" height="52" />
      <path d="M177 140l2-44h4l1-26h3l1-26h2l2-38 2 38h2l1 26h3l1 26h4l2 44z" />
      <rect x="213" y="82" width="16" height="58" />
      <rect x="233" y="100" width="22" height="40" />
      <path d="M259 140V76l8-9 8 9v64z" />
      <rect x="279" y="92" width="14" height="48" />
      <path d="M297 140l4-82h12l-2 82z" />
      <rect x="317" y="102" width="20" height="38" />
      <path d="M350 140V40h2v14c22 22 34 50 36 86z" />
      <rect x="391" y="114" width="9" height="26" />
    </svg>
  );
}
