<script setup lang="ts">
import { PhCircleNotch, PhFilePdf } from '@phosphor-icons/vue'
import { Button, type ButtonVariants } from '@/presentation/components/ui/button'

withDefaults(
  defineProps<{ label: string; text?: string; size?: ButtonVariants['size']; loading?: boolean; disabled?: boolean }>(),
  { text: 'PDF', size: 'xs', loading: false, disabled: false },
)
</script>

<template>
  <Button variant="outline" :size="size" :aria-label="label" :title="label" :aria-busy="loading" :disabled="disabled || loading">
    <component :is="loading ? PhCircleNotch : PhFilePdf" weight="bold" :class="loading && 'animate-spin'" aria-hidden="true" />
    {{ text }}
  </Button>
</template>
