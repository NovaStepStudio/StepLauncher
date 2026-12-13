<script setup lang="ts">
import { MotionConfig } from 'motion-v';
import Hero from './Components/Hero.vue';
import Stable from './Components/Stable.vue';
import AndroidDownload from './Components/AndroidDownload.vue';
import Prerelease from './Components/Prerelease.vue';
import Requirements from './Components/Requirements.vue';
import Steps from './Components/Steps.vue';
</script>

<template>
    <div class="Download">
        <MotionConfig reduced-motion="user">
            <Hero />
            <Stable />
            <AndroidDownload />
            <Prerelease />
            <Requirements />
            <Steps />
        </MotionConfig>
    </div>
</template>

<style scoped lang="scss">
.Download{
    display: flex;
    flex-direction: column;
    background: #000;
    overflow-x: clip;
}
</style>
