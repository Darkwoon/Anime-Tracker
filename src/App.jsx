import { useState, useEffect } from 'react'

function App() {
  const [query, setQuery] = useState('')
  const [animeList, setAnimeList] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('search') // 'search' | 'watchlist'

  // localStorage'dan kayıtlı listeyi yükle
  const [watchlist, setWatchlist] = useState(() => {
    const saved = localStorage.getItem('anime-watchlist')
    return saved ? JSON.parse(saved) : []
  })

  // Liste her değiştiğinde localStorage'a kaydet
  useEffect(() => {
    localStorage.setItem('anime-watchlist', JSON.stringify(watchlist))
  }, [watchlist])

  const searchAnime = async (e) => {
    e.preventDefault()
    if (!query.trim()) return

    setLoading(true)
    setError('')

    const graphqlQuery = `
      query ($search: String) {
        Page(page: 1, perPage: 12) {
          media(search: $search, type: ANIME, sort: POPULARITY_DESC) {
            id
            title {
              romaji
              english
            }
            coverImage {
              large
            }
            averageScore
            episodes
          }
        }
      }
    `

    try {
      const res = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          query: graphqlQuery,
          variables: { search: query },
        }),
      })

      if (!res.ok) throw new Error('API yanıt vermedi')
      const json = await res.json()
      setAnimeList(json.data?.Page?.media || [])
    } catch (err) {
      setError('Animeler yüklenirken bir hata oluştu. Tekrar dene.')
    } finally {
      setLoading(false)
    }
  }

  const addToWatchlist = (anime) => {
    if (watchlist.some((item) => item.id === anime.id)) return
    const newItem = {
      id: anime.id,
      title: anime.title.english || anime.title.romaji,
      image: anime.coverImage?.large,
      score: anime.averageScore ? (anime.averageScore / 10).toFixed(1) : 'N/A',
      totalEpisodes: anime.episodes || 0,
      watchedEpisodes: 0,
      status: 'İzliyorum',
    }
    setWatchlist([newItem, ...watchlist])
  }

  const removeFromWatchlist = (id) => {
    setWatchlist(watchlist.filter((item) => item.id !== id))
  }

  const updateStatus = (id, newStatus) => {
    setWatchlist(
      watchlist.map((item) =>
        item.id === id ? { ...item, status: newStatus } : item
      )
    )
  }

  const updateEpisodes = (id, delta) => {
    setWatchlist(
      watchlist.map((item) => {
        if (item.id !== id) return item
        const next = Math.max(0, item.watchedEpisodes + delta)
        const maxLimit = item.totalEpisodes || 9999
        const capped = Math.min(next, maxLimit)
        return { ...item, watchedEpisodes: capped }
      })
    )
  }

  const setEpisodeCount = (id, value) => {
    const digitsOnly = value.replace(/\D/g, '').slice(0, 4)
    const parsed = parseInt(digitsOnly, 10)
    const num = isNaN(parsed) ? 0 : parsed

    setWatchlist(
      watchlist.map((item) => {
        if (item.id !== id) return item
        const maxLimit = item.totalEpisodes || 9999
        const capped = Math.min(num, maxLimit)
        return { ...item, watchedEpisodes: capped }
      })
    )
  }

  // İzleme süresi takibi ************

  const [totalWatchSeconds, setTotalWatchSeconds] = useState(() => {
    const saved = localStorage.getItem('anime-watch-seconds')
    return saved ? parseInt(saved, 10) : 0
  })
  const [isTracking, setIsTracking] = useState(false)
  const [sessionStart, setSessionStart] = useState(null)
  const [now, setNow] = useState(Date.now())
  const [trackingAnime, setTrackingAnime] = useState('Genel')

  useEffect(() => {
    localStorage.setItem('anime-watch-seconds', totalWatchSeconds.toString())
  }, [totalWatchSeconds])

  useEffect(() => {
    if (!isTracking) return
    const interval = setInterval(() => {
      setNow(Date.now())
    }, 1000)
    return () => clearInterval(interval)
  }, [isTracking])

  const toggleTracking = () => {
    if (!isTracking) {
      const current = Date.now()
      setSessionStart(current)
      setNow(current)
      setIsTracking(true)
    } else {
      const elapsed = sessionStart ? Math.floor((Date.now() - sessionStart) / 1000) : 0
      setTotalWatchSeconds((prev) => prev + elapsed)
      setSessionStart(null)
      setIsTracking(false)
    }
  }

  const currentSessionSeconds =
    isTracking && sessionStart ? Math.max(0, Math.floor((now - sessionStart) / 1000)) : 0
  const displayedSeconds = totalWatchSeconds + currentSessionSeconds

  const formatWatchTime = (secs) => {
    const h = Math.floor(secs / 3600)
    const m = Math.floor((secs % 3600) / 60)
    const s = secs % 60
    return `${h} sa ${m} dk ${s} sn`
  }
  
  return (
    <div className="min-h-screen bg-[#ffd4e5] text-slate-100 p-6">
      <div className="max-w-5xl mx-auto">
        <header className="text-center mb-8">
          <h1 
          style={{ WebkitTextStroke: '0.8px rgba(0, 0, 0, 0.7)', paintOrder: 'stroke fill' }}
          className="text-4xl font-bold text-[#ed6bde] mb-2 drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]">
            Anime Tracker
          </h1>
          <p className="text-slate-700">
            Anime ara, keşfet ve kendi izleme listeni takip et
          </p>
        </header>

        {/* Sekmeler */}       

        <div className="flex justify-center gap-4 mb-8">
          <button
            onClick={() => setActiveTab('search')}
            style={{ textShadow: '1px 1px 2px rgba(0, 0, 0, 0.5)' }}
            className={`px-5 py-2.5 rounded-xl font-semibold transition cursor-pointer border ${
              activeTab === 'search'
                ? 'bg-[#78bfcf] text-white border-slate-600'
                : 'bg-[#e392f7] text-slate-100 hover:text-white border-transparent'
            }`}
          >
            🔍 Anime Ara
          </button>
          <button
            onClick={() => setActiveTab('watchlist')}
            style={{ textShadow: '1px 1px 2px rgba(0, 0, 0, 0.5)' }}
            className={`px-5 py-2.5 rounded-xl font-semibold transition cursor-pointer border ${
              activeTab === 'watchlist'
                ? 'bg-[#78bfcf] text-white border-slate-600'
                : 'bg-[#e392f7] text-slate-100 hover:text-white border-transparent'
            }`}
          >
            📌 Listem ({watchlist.length})
          </button>
        </div>

        {/* İZLEME SAYACI  */}

        <div className="max-w-2xl mx-auto mb-8 px-5 py-3.5 rounded-2xl bg-[#ffe6f2] border border-[#f3d1e4] shadow-md shadow-pink-200/50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xl">⏱️</span>
            <div>
              <p className="text-xs text-[#6b5b7b] font-medium">
                Toplam Anime İzleme Süresi {isTracking && <span className="text-[#2b6e49] font-semibold">• Kaydediliyor</span>}
              </p>
              <p className="text-lg font-bold text-[#4a3b5c]">
                {formatWatchTime(displayedSeconds)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Hangi animeyi izlediğini seçme kutusu */}
            <select
              value={trackingAnime}
              onChange={(e) => setTrackingAnime(e.target.value)}
              className="bg-[#f4ebff] text-xs text-[#5b427a] px-2.5 py-2 rounded-xl border border-[#dec9fa] focus:outline-none max-w-[140px]"
            >
              <option value="Genel">Genel İzleme</option>
              {watchlist.map((anime) => (
                <option key={anime.id} value={anime.title}>
                  {anime.title}
                </option>
              ))}
            </select>

            {/* Aç / Kapat Butonu */}
            <button
              onClick={toggleTracking}
              className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition cursor-pointer shadow-xs ${
                isTracking
                  ? 'bg-[#e06c88] hover:bg-[#c84b6a]'
                  : 'bg-[#78bfcf] hover:bg-[#63aec0]'
              }`}
            >
              {isTracking ? '⏸ Durdur' : '▶ Başlat'}
            </button>
          </div>
        </div>

        {/* ARAMA SEKMESİ */}
        {activeTab === 'search' && (
          <>
            <form onSubmit={searchAnime} className="flex gap-3 max-w-xl mx-auto mb-10">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Anime adı yaz... (örn: One Piece, Demon Slayer)"
                className="flex-1 px-4 py-3 rounded-xl bg-[#ffc2d9] text-slate-800 border border-slate-700 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 rounded-xl bg-[#fcb1ce] text-slate-700 hover:bg-[#78bfcf] font-semibold transition cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Aranıyor...' : 'Ara'}
              </button>
            </form>

            {error && <p className="text-center text-red-400 mb-6">{error}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {animeList.map((anime) => {
                const isAdded = watchlist.some((item) => item.id === anime.id)
                return (
                  <div
                    key={anime.id}
                    className="bg-[#ffe6f2] rounded-xl overflow-hidden border border-[#f3d1e4] hover:border-[#cfa8e0] transition flex flex-col"
                  >
                    <img
                      src={anime.coverImage?.large}
                      alt={anime.title.english || anime.title.romaji}
                      className="w-full h-64 object-cover"
                    />
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <h2 className="font-semibold text-base text-[#4a3b5c] line-clamp-2 mb-2">
                          {anime.title.english || anime.title.romaji}
                        </h2>
                        <div className="flex justify-between text-xs text-[#6b5b7b]">
                          <span>⭐ {anime.averageScore ? (anime.averageScore / 10).toFixed(1) : 'N/A'}</span>
                          <span>{anime.episodes ? `${anime.episodes} bölüm` : '? bölüm'}</span>
                        </div>
                      </div>

                      <button
                        onClick={() => addToWatchlist(anime)}
                        disabled={isAdded}
                        className={`w-full py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                          isAdded
                            ? 'bg-[#d6f5e3] text-[#2b6e49] border border-[#a8e6c3] cursor-default'
                            : 'bg-[#78bfcf] hover:bg-[#63aec0] text-white'
                        }`}
                      >
                        {isAdded ? '✓ Listende' : '+ Listeme Ekle'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}

        {/* LİSTEM SEKMESİ */}
        {activeTab === 'watchlist' && (
          <div>
            {watchlist.length === 0 ? (
              <p className="text-center text-slate-700 py-12">
                Listen henüz boş. "Anime Ara" sekmesinden sevdiğin animeleri ekleyebilirsin.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {watchlist.map((item) => (
                  <div
                    key={item.id}
                    className="bg-[#ffe6f2] rounded-xl overflow-hidden border border-[#f3d1e4] shadow-md shadow-pink-200/50 flex flex-col"
                  >
                    <div className="flex gap-4 p-4">
                      <img
                        src={item.image}
                        alt={item.title}
                        className="w-20 h-28 object-cover rounded-lg shrink-0"
                      />
                      <div className="flex-1 flex flex-col justify-between">
                        <h3 className="font-semibold text-[#4a3b5c] line-clamp-2">{item.title}</h3>
                        <select
                          value={item.status}
                          onChange={(e) => updateStatus(item.id, e.target.value)}
                          className="mt-2 bg-[#f4ebff] text-xs text-[#5b427a] px-2 py-1.5 rounded-lg border border-[#dec9fa] focus:outline-none focus:border-indigo-500"
                        >
                          <option value="İzliyorum">İzliyorum</option>
                          <option value="Tamamladım">Tamamladım</option>
                          <option value="İzleyeceğim">İzleyeceğim</option>
                        </select>
                      </div>
                    </div>

                    <div className="px-4 py-3 bg-[#cfa8e0] border-t border-[#c4e7ef] flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-[#6b5b7b]">Bölüm:</span>
                        <button
                          onClick={() => updateEpisodes(item.id, -1)}
                          className="w-6 h-6 rounded bg-[#d6f0f5] hover:bg-[#bce3eb] text-[#2c6e7f] font-bold cursor-pointer"
                        >
                          -
                        </button>

                        <input
                          type="text"
                          inputMode="numeric"
                          value={item.watchedEpisodes || ''}
                          placeholder="0"
                          onKeyDown={(e) => {
                            if (
                              !/[0-9]/.test(e.key) &&
                              !['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'].includes(e.key) &&
                              !e.ctrlKey &&
                              !e.metaKey
                            ) {
                              e.preventDefault()
                            }
                          }}     
                          onChange={(e) => setEpisodeCount(item.id, e.target.value)}
                          className="w-12 h-6 text-center rounded bg-white/90 text-[#4a3b5c] placeholder:text-[#4a3b5c] focus:placeholder-transparent font-semibold border border-[#b689cc] focus:outline-none focus:border-[#78bfcf]"
                        />                          
                    
                        <span className="font-semibold text-[#4a3b5c]">
                          / {item.totalEpisodes || '?'}
                        </span>       

                        <button
                          onClick={() => updateEpisodes(item.id, 1)}
                          className="w-6 h-6 rounded bg-[#d6f0f5] hover:bg-[#bce3eb] text-[#2c6e7f] font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>

                      <button
                        onClick={() => removeFromWatchlist(item.id)}
                        className="text-xs font-semibold px-2.5 h-6 rounded-lg bg-white/90 hover:bg-white text-[#e64343] hover:text-[#c84b6a] border border-[#b689cc] transition cursor-pointer"
                      >
                        Kaldır
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default App