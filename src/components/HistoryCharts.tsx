import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  YAxis
} from 'recharts';

type Props = {chartData: {name: string; yield: number; deliveries: number}[]};

export const YieldChart = ({chartData}: Props) => (
  <ResponsiveContainer width="99%" height="100%">
    <AreaChart data={chartData}>
      <defs>
        <linearGradient id="colorYield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.45}/>
          <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
        </linearGradient>
      </defs>
      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1b1b1f" strokeOpacity={0.4} />
      <XAxis
        dataKey="name"
        axisLine={false}
        tickLine={false}
        tick={{ fill: '#666', fontSize: 10, fontWeight: 'bold' }}
      />
      <Tooltip
        contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', borderRadius: '16px', fontSize: '10px' }}
        itemStyle={{ color: '#f59e0b', fontWeight: 'black' }}
      />
      <Area
        type="monotone"
        dataKey="yield"
        stroke="#f59e0b"
        strokeWidth={3}
        fillOpacity={1}
        fill="url(#colorYield)"
      />
    </AreaChart>
  </ResponsiveContainer>
);

export const DeliveryChart = ({chartData}: Props) => (
  <ResponsiveContainer width="99%" height="100%">
    <BarChart data={chartData}>
      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1b1b1f" strokeOpacity={0.4} />
      <XAxis
        dataKey="name"
        axisLine={false}
        tickLine={false}
        tick={{ fill: '#666', fontSize: 10, fontWeight: 'bold' }}
      />
      <YAxis
        axisLine={false}
        tickLine={false}
        tick={{ fill: '#666', fontSize: 10, fontWeight: 'bold' }}
        allowDecimals={false}
        width={30}
      />
      <Tooltip
        cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }}
        contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', borderRadius: '16px', fontSize: '10px' }}
        itemStyle={{ color: '#3b82f6', fontWeight: 'black' }}
      />
      <Bar
        dataKey="deliveries"
        fill="#3b82f6"
        radius={[4, 4, 0, 0]}
        maxBarSize={40}
      />
    </BarChart>
  </ResponsiveContainer>
);
