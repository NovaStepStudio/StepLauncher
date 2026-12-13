<script setup lang="ts">
import { MotionConfig } from 'motion-v';
import Hero from './Components/Hero.vue';
import Project from './Components/Project.vue';
import HowItWorks from './Components/HowItWorks.vue';
import Yggdrasil from './Components/Yggdrasil.vue';
import Stack from './Components/Stack.vue';
import Ecosystem from './Components/Ecosystem.vue';
import Studio from './Components/Studio.vue';
</script>

<template>
    <div class="About">
        <MotionConfig reduced-motion="user">
            <Hero />
            <Project />
            <HowItWorks />
            <Yggdrasil />
            <Stack />
            <Ecosystem />
            <Studio />
        </MotionConfig>
    </div>
</template>

<style scoped lang="scss">
.About{
    display: flex;
    flex-direction: column;
    background: #000;
    overflow-x: clip;
}
</style>
