import React, { useState, useEffect } from 'react';
import { Search, MapPin, Loader2 } from 'lucide-react';

export default function LocationSearch({ placeholder, onSelect }) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showResults, setShowResults] = useState(false);

    useEffect(() => {
        const delayDebounceFn = setTimeout(async () => {
            if (query.length > 2) {
                setLoading(true);
                try {
                    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5`);
                    const data = await response.json();
                    setResults(data);
                    setShowResults(true);
                } catch (error) {
                    console.error('Search error:', error);
                } finally {
                    setLoading(false);
                }
            } else {
                setResults([]);
                setShowResults(false);
            }
        }, 500); // 500ms debounce

        return () => clearTimeout(delayDebounceFn);
    }, [query]);

    const handleSelect = (item) => {
        setQuery(item.display_name);
        setShowResults(false);
        onSelect({
            name: item.display_name,
            lat: parseFloat(item.lat),
            lng: parseFloat(item.lon)
        });
    };

    return (
        <div className="relative w-full">
            <div className="relative">
                <input
                    className="input pr-10"
                    placeholder={placeholder}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onFocus={() => query.length > 2 && setShowResults(true)}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted">
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                </div>
            </div>

            {showResults && results.length > 0 && (
                <div className="absolute top-full left-0 right-0 z-[3000] mt-2 glass-panel overflow-hidden animate-slide-up max-h-60 overflow-y-auto">
                    {results.map((item, index) => (
                        <div
                            key={index}
                            className="p-3 hover:bg-primary/20 cursor-pointer border-b border-white/5 last:border-none flex items-start gap-2 text-sm transition-colors"
                            onClick={() => handleSelect(item)}
                        >
                            <MapPin className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                            <span>{item.display_name}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
