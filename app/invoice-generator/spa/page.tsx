import type { Metadata } from "next";
import InvoiceGenerator from "../InvoiceGenerator";

export const metadata: Metadata = {
  title: "Spa Invoice | The 2020 Wellness Spa",
  description:
    "Prefilled GST tax invoice for The 2020 Wellness Spa. Pick a service and its SAC code, price and GST rate fill in automatically.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SpaInvoicePage() {
  return <InvoiceGenerator preset="spa" />;
}
