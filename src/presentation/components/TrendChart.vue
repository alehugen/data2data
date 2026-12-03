<script setup lang="ts">
import { computed } from 'vue'
import VChart from 'vue-echarts'
import ChartEmpty from './ChartEmpty.vue'
import { useChartTheme } from '@/presentation/composables/useChartTheme'
import { trendHasData, trendOption, type TrendSeries } from '@/presentation/trendChart'

const props = withDefaults(
  defineProps<{
    categories: string[]
    series: TrendSeries[]
    height?: number
    highlightIndex?: number
  }>(),
  { height: 280, highlightIndex: undefined },
)

const theme = useChartTheme()

const hasData = computed(() => trendHasData(props.series))
const option = computed(() => trendOption(props, theme.value))
</script>

<template>
  <ChartEmpty v-if="!hasData" />
  <VChart v-else :option="option" :style="{ height: `${height}px` }" autoresize />
</template>
