import type { Metadata } from "next";
import InvoiceGenerator from "../../InvoiceGenerator";

export const metadata: Metadata = {
  title: "Spa Invoice (Half A4) | The 2020 Wellness Spa",
  description:
    "Prefilled half-A4 (210 × 148 mm) GST tax invoice for The 2020 Wellness Spa in a classic ruled layout.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SpaInvoiceV2Page() {
  return <InvoiceGenerator preset="spa" template="half" />;
}
