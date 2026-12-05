"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useInView } from "react-intersection-observer";
import { Product } from "@/types/api";
import { ProductGrid } from "@/components/ProductGrid";
import { getProducts } from "@/lib/api";
import { ProductCardSkeleton } from "@/components/ui/Skeleton";

import { useSearchParams } from "next/navigation";

export function SortProducts({
  initialProducts,
  totalPages,
  searchParams,
  activeCategoryId
}: {
  initialProducts: Product[];
  totalPages: number;
  searchParams: { category?: string; search?: string; sort?: string };
  activeCategoryId?: string;
}) {
  const router = useRouter();
  const currentSearchParams = useSearchParams();
  const searchVal = currentSearchParams.get("search") || "";
  const categoryVal = currentSearchParams.get("category") || activeCategoryId || "";
  const sortVal = currentSearchParams.get("sort") || searchParams.sort || "";
  
  const [products, setProducts] = useState(initialProducts);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);

  // Sync products live on URL query parameter changes (e.g. typing in live search bar)
  useEffect(() => {
    let isMounted = true;
    async function updateProducts() {
      let sortField = searchVal ? "relevance" : "createdAt";
      let sortOrder: "asc" | "desc" = "desc";
      if (sortVal === "price-asc") {
        sortField = "price";
        sortOrder = "asc";
      } else if (sortVal === "price-desc") {
        sortField = "price";
        sortOrder = "desc";
      }

      try {
        const res = await getProducts({
          limit: 20,
          page: 1,
          category: categoryVal,
          search: searchVal,
          sort: sortField,
          order: sortOrder
        });
        if (isMounted && res && 'data' in res) {
          setProducts(res.data);
          setPage(1);
        }
      } catch (err) {
        console.error("Live search update error:", err);
      }
    }

    updateProducts();
    return () => { isMounted = false; };
  }, [searchVal, categoryVal, sortVal]);

  const { ref, inView } = useInView({
    threshold: 0,
    rootMargin: "400px",
  });

  useEffect(() => {
    if (inView && page < totalPages && !loadingMore && !error) {
      loadMore();
    }
  }, [inView, page, totalPages, loadingMore, error]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      
      let sortField = (currentSearchParams.get("search") || searchParams.search) ? "relevance" : "createdAt";
      let sortOrder: "asc" | "desc" = "desc";
      if (searchParams.sort === "price-asc") {
        sortField = "price";
        sortOrder = "asc";
      } else if (searchParams.sort === "price-desc") {
        sortField = "price";
        sortOrder = "desc";
      }

      const res = await getProducts({
        limit: 20,
        page: nextPage,
        category: activeCategoryId,
        search: searchParams.search,
        sort: sortField,
        order: sortOrder
      });

      // TypeScript knows res is ProductsResponse since we updated getProducts
      const newProducts = 'data' in res ? res.data : (res as any).data || res;
      
      if (Array.isArray(newProducts)) {
        setProducts((prev) => [...prev, ...newProducts]);
        setPage(nextPage);
      }
    } catch (err) {
      console.error("Failed to load more products:", err);
      setError(true);
    } finally {
      setLoadingMore(false);
    }
  }



  function handleSortChange(sortVal: string) {
    const params = new URLSearchParams();
    if (searchParams.category) params.set("category", searchParams.category);
    if (searchParams.search) params.set("search", searchParams.search);
    if (sortVal && sortVal !== "default") params.set("sort", sortVal);
    
    router.push(`/shop?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end">
        <select
          aria-label="Sort products"
          className="h-10 w-auto rounded border border-line bg-white px-3 text-sm outline-none focus:border-ink"
          value={searchParams.sort || "default"}
          onChange={(event) => handleSortChange(event.target.value)}
        >
          <option value="default">Default sort</option>
          <option value="price-asc">Price low to high</option>
          <option value="price-desc">Price high to low</option>
        </select>
      </div>
      
      <ProductGrid products={products} />
      
      {page < totalPages && !error && (
        <div ref={ref} className="grid grid-cols-2 gap-x-4 gap-y-10 pt-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      )}

      {error && (
        <div className="py-10 text-center">
          <p className="mb-4 text-sm text-red-500">Failed to load more products.</p>
          <button 
            onClick={() => setError(false)} 
            className="rounded border border-line bg-white px-4 py-2 text-sm hover:bg-neutral-50"
          >
            Try Again
          </button>
        </div>
      )}
    </div>
  );
}
