export const metadata = {
  title: 'Resale Listing Generator',
  description: 'SEO titles/descriptions + eBay sold-comp pricing',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#f3f4f6', color: '#111827' }}>
        {children}
      </body>
    </html>
  );
}
