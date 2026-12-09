export interface CinemaEpisode {
  id: string;
  videoId: string;
  /** Missing verification always means an official external link, never a player. */
  verifiedEmbed?: { rightsEvidence: string; playbackEvidence: string; verifiedOn: string };
  titleZh: string;
  titleVi: string;
}
export interface CinemaSeries {
  id: string;
  titleZh: string;
  titleVi: string;
  seasonVi: string;
  publisher: string;
  publisherUrl: string;
  topics: string;
  difficulty: string;
  episodes: readonly CinemaEpisode[];
}

// Publisher uploads only. No third-party captions, posters or audio are republished.
export const cinemaSeries: readonly CinemaSeries[] = [
  {
    id: "peppa-mandarin", titleZh: "小猪佩奇", titleVi: "Heo Peppa", seasonVi: "Mùa 1",
    publisher: "Peppa Pig", publisherUrl: "https://www.youtube.com/watch?v=gi27JMsacEE",
    topics: "Gia đình, chơi ngoài trời", difficulty: "Giọng thoại ngắn, phù hợp luyện nghe chuyện gia đình.",
    episodes: [{ id: "peppa-muddy-puddles", videoId: "RT1yYLfqNhU", titleZh: "泥坑", titleVi: "Vũng bùn" }]
  },
  {
    id: "fox-journey", titleZh: "西游记", titleVi: "Tây Du Ký", seasonVi: "Bản kể của Little Fox",
    publisher: "Little Fox Chinese", publisherUrl: "https://chinese.littlefox.com/en/story/contents_list/DP000756",
    topics: "Phiêu lưu, thần thoại", difficulty: "Có từ cổ và tên riêng. Nên nghe theo từng đoạn.",
    episodes: [
      { id: "fox-journey-1-4", videoId: "vhsG3GQSPCs", titleZh: "西游记 第一至四章", titleVi: "Tuyển tập từ chương 1 đến 4" },
      { id: "fox-journey-5-8", videoId: "exAXRuF9YOM", titleZh: "西游记 第五至八章", titleVi: "Tuyển tập từ chương 5 đến 8" }
    ]
  }
];
export const cinemaEpisodes = cinemaSeries.flatMap(series => series.episodes);
export function episodeHref(episode: CinemaEpisode): string { return "https://www.youtube.com/watch?v=" + encodeURIComponent(episode.videoId); }
export function episodeById(id: string | null) { return cinemaEpisodes.find(episode => episode.id === id); }
