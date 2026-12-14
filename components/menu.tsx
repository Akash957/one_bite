"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Flame,
  Search,
  X,
  UtensilsCrossed,
} from "lucide-react";
import { Picture } from "./picture";
import type { EntryView } from "@/lib/catalog";
import { diets, money } from "@/lib/catalog";

export function DishCard({
  item,
  category,
}: {
  item: EntryView;
  category?: string;
}) {
  return (
    <Link href={"/menu/" + item.slug} className="dish-card">
      <div className="dish-photo">
        <Picture
          media={item.media}
          sizes="(max-width: 620px) 95vw, (max-width: 960px) 46vw, 24vw"
        />
        {category && <span className="category-tag">{category}</span>}
      </div>
      <div className="dish-body">
        <h3>{item.title}</h3>
        <p>{item.description}</p>
        <div className="dish-foot">
          <span>
            <strong>{money(item.price)}</strong>
            {item.sample && <small>Sample menu</small>}
          </span>
          <span className="card-arrow">
            <ArrowUpRight size={18} />
          </span>
        </div>
      </div>
    </Link>
  );
}
export function MenuGrid({
  dishes,
  categories,
  home = false,
  heading,
  initialCategory = "",
}: {
  dishes: EntryView[];
  categories: EntryView[];
  home?: boolean;
  heading?: string;
  initialCategory?: string;
}) {
  const [category, setCategory] = useState(initialCategory);
  const [diet, setDiet] = useState("");
  const [query, setQuery] = useState("");
  const lookup = new Map(categories.map((c) => [c.id, c]));
  const matches = dishes.filter(
    (d) =>
      (!category || lookup.get(d.categoryId || "")?.slug === category) &&
      (!diet || d.diet === diet) &&
      (d.title + " " + d.description)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const cards = home ? matches.slice(0, 4) : matches;
  return (
    <section className={"wrap menu-section " + (home ? "home-menu" : "")}>
      {home && (
        <div className="section-heading">
          <div>
            <div className="eyebrow">
              <Flame size={15} /> FROM THE KITCHEN
            </div>
            <h2>
              {heading}
              <i>.</i>
            </h2>
          </div>
          <Link className="text-link" href="/menu">
            View full menu <ArrowRight size={16} />
          </Link>
        </div>
      )}
      {!home && (
        <div className="search-row">
          <label className="search-field">
            <Search size={19} />
            <input
              type="search"
              aria-label="Search menu"
              placeholder="Search dishes or ingredients"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="select-wrap">
            <select
              aria-label="Dietary preference"
              value={diet}
              onChange={(e) => setDiet(e.target.value)}
            >
              <option value="">All dietary options</option>
              {diets.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <ChevronDown size={15} />
          </label>
        </div>
      )}
      <div className="filter-row" aria-label="Filter by category">
        <button
          type="button"
          aria-pressed={!category}
          onClick={() => setCategory("")}
        >
          All {home ? "picks" : "dishes"}
        </button>
        {categories.map((c) => (
          <button
            type="button"
            key={c.id}
            aria-pressed={category === c.slug}
            onClick={() => setCategory(c.slug)}
          >
            {c.title}
          </button>
        ))}
      </div>
      {cards.length ? (
        <div className="dish-grid">
          {cards.map((d) => (
            <DishCard
              key={d.id}
              item={d}
              category={lookup.get(d.categoryId || "")?.title}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <UtensilsCrossed />
          <h3>No dishes match this selection.</h3>
          <button
            className="text-link"
            onClick={() => {
              setCategory("");
              setDiet("");
              setQuery("");
            }}
          >
            Clear filters <X size={15} />
          </button>
        </div>
      )}
    </section>
  );
}
