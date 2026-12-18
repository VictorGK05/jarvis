export const SAMPLE = {
  current: { time: '2026-12-14T10:00', temperature_2m: 2.4, apparent_temperature: -1.2, weather_code: 3, wind_speed_10m: 12, relative_humidity_2m: 80, is_day: 1 },
  hourly: { time: ['2026-12-14T10:00', '2026-12-14T11:00'], temperature_2m: [2, 3], precipitation_probability: [10, 20], weather_code: [3, 3] },
  daily: {
    time: ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'],
    weather_code: [3, 63, 73, 0, 2, 95, 1],
    temperature_2m_max: [4, 6, -1, 8, 30, 15, 2],
    temperature_2m_min: [-2, 2, -7, 0, 18, 9, -3],
    precipitation_probability_max: [10, 85, 70, 0, 5, 60, 0],
    precipitation_sum: [0, 8, 2, 0, 0, 4, 0],
    snowfall_sum: [0, 0, 5, 0, 0, 0, 0],
    wind_speed_10m_max: [10, 20, 45, 5, 10, 30, 10],
    sunrise: Array(7).fill('2026-12-14T07:40'),
    sunset: Array(7).fill('2026-12-14T16:30'),
  },
}

