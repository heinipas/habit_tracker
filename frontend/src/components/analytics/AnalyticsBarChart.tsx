import React, { useEffect, useRef } from 'react';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
  type ChartConfiguration
} from 'chart.js';
import {
  darkenAnalyticsBarColor,
  type AnalyticsBarBucket
} from '../../utils/analyticsBars';
import { formatAnalyticsTooltipNumber } from '../../utils/analytics';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

interface AnalyticsBarChartProps {
  buckets: readonly AnalyticsBarBucket[];
  selectedColor: string | null;
  unit: string | null;
  resolution: 'day' | 'week' | 'month';
}

export const AnalyticsBarChart: React.FC<AnalyticsBarChartProps> = ({
  buckets,
  selectedColor,
  unit,
  resolution
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart<'bar'> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const baseColor = selectedColor ?? '#3b82f6';
    const weekendColor = darkenAnalyticsBarColor(baseColor);
    const selectedBorderColor = '#111827';
    const labels = buckets.map((bucket) => bucket.label);
    const data = buckets.map((bucket) => bucket.value);
    const backgroundColors = buckets.map((bucket) =>
      bucket.isWeekend ? weekendColor : baseColor
    );
    const borderColors = buckets.map((bucket) =>
      bucket.isSelected ? selectedBorderColor : bucket.isWeekend ? weekendColor : baseColor
    );

    const configuration: ChartConfiguration<'bar'> = {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: unit ?? 'Value',
          data,
          backgroundColor: backgroundColors,
          borderColor: borderColors,
          borderWidth: buckets.map((bucket) => bucket.isSelected ? 2 : 1),
          borderRadius: 2,
          minBarLength: 3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (items) => {
                const index = items[0]?.dataIndex ?? 0;
                const bucket = buckets[index];
                return bucket.label;
              },
              label: (context) => {
                const bucket = buckets[context.dataIndex];
                const value = bucket.value;
                const formatted = value === null ? 'Missing' : formatAnalyticsTooltipNumber(value);
                const range = bucket.startDate === bucket.endDate
                  ? bucket.startDate
                  : `${bucket.startDate} to ${bucket.endDate}`;
                const aggregation = bucket.aggregation ? ` (${bucket.aggregation})` : '';
                return [`${range}${aggregation}`, `${formatted}${unit ? ` ${unit}` : ''}`];
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { maxRotation: 45, minRotation: 0, autoSkip: true, maxTicksLimit: resolution === 'day' ? 14 : 12 }
          },
          y: {
            beginAtZero: true,
            grid: { color: '#e5e7eb' }
          }
        }
      }
    };

    if (chartRef.current) {
      chartRef.current.destroy();
    }
    chartRef.current = new Chart(canvas, configuration);

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [buckets, selectedColor, unit, resolution]);

  return (
    <div
      role="img"
      aria-label={`Bar chart with ${buckets.length} ${resolution} buckets`}
      style={{ height: '320px', width: '100%' }}
    >
      <canvas ref={canvasRef} />
    </div>
  );
};
