import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/layout/footer";
import { DynamicProductDetailLoader } from "@/components/product/dynamic-product-detail-loader";
import { ProductDetailContent } from "@/components/product/product-detail-content";
import { ProductPageSkeleton } from "@/components/skeletons/page-skeletons";
import { CATALOG_PRODUCTS, getProductBySlug } from "@/data/products";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveProductMetaServer } from "@/lib/product-live";
import { SITE_URL } from "@/data/site";

export async function generateStaticParams() {
  return CATALOG_PRODUCTS.map((product) => ({
    slug: product.id,
  }));
}

export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  // Live mode: real (admin-created) products are not in the static
  // catalog — metadata must come from the API, same source the page
  // body renders from, or the tab says «محصول یافت نشد» on a live page.
  if (IS_LIVE_API) {
    const live = await fetchLiveProductMetaServer(slug);
    if (live) {
      return {
        title: live.title,
        description: live.description || undefined,
        alternates: { canonical: `${SITE_URL}/products/${live.slug}` },
        openGraph: {
          title: `${live.title} | الماس اخوان`,
          description: live.description || undefined,
          url: `${SITE_URL}/products/${live.slug}`,
          images: live.image ? [{ url: live.image, alt: live.title }] : undefined,
        },
      };
    }
  }
  const product = getProductBySlug(slug);

  if (!product) {
    return {
      title: "محصول یافت نشد",
    };
  }

  return {
    title: product.title,
    description: product.description,
    alternates: { canonical: `${SITE_URL}/products/${product.id}` },
    openGraph: {
      title: `${product.title} | الماس اخوان`,
      description: product.description,
      url: `${SITE_URL}/products/${product.id}`,
      images: product.image ? [{ url: product.image, alt: product.title }] : undefined,
    },
  };
}

async function ProductDetailLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    return <DynamicProductDetailLoader slug={slug} />;
  }

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    image: product.image ? [`${SITE_URL}${product.image}`] : undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: "IRR",
      price: Math.round(product.price * 10),
      availability: "https://schema.org/InStock",
      url: `${SITE_URL}/products/${product.id}`,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <ProductDetailContent product={product} />
    </>
  );
}

function ProductDetailFallback() {
  return <ProductPageSkeleton />;
}

export default function ProductDetailPage({
  params,
}: PageProps<"/products/[slug]">) {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense fallback={<ProductDetailFallback />}>
        <ProductDetailLoader params={params} />
      </Suspense>
      <Footer />
    </div>
  );
}
