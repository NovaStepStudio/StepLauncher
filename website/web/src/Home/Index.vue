<script setup lang="ts">
import { MotionConfig } from 'motion-v';
import Hero from './Components/Hero.vue';
import TechStrip from './Components/TechStrip.vue';
import FeatureGrid from './Components/FeatureGrid.vue';
import Tour from './Components/Tour.vue';
import GameVersions from './Components/GameVersions.vue';
import Instances from './Components/Instances.vue';
import Mods from './Components/Mods.vue';
import Performance from './Components/Performance.vue';
import Mobile from './Components/Mobile.vue';
import OpenSource from './Components/OpenSource.vue';
import DiscordCTA from './Components/DiscordCTA.vue';
import DownloadCTA from './Components/DownloadCTA.vue';
import BadApple from './Components/BadApple.vue';
import { useBadApple } from './Composables/useBadApple';

// Easter egg Bad Apple: ?apple, Konami o 5 clics en el logo del Hero.
const { abierto, cerrar, clicsLogo } = useBadApple();
</script>

<template>
    <!-- reducedMotion="user": si el sistema pide menos movimiento, Motion
         desactiva las animaciones de scroll y entrada por su cuenta. Va
         dentro de .Home porque MotionConfig no renderiza un elemento raíz
         y la transición de página necesita un nodo real. -->
    <div class="Home">
        <MotionConfig reduced-motion="user">
            <Hero @clic-logo="clicsLogo" />
            <TechStrip />
            <FeatureGrid />
            <Tour />
            <GameVersions />
            <Instances />
            <Mods />
            <Performance />
            <Mobile />
            <OpenSource />
            <DiscordCTA />
            <DownloadCTA />
            <BadApple v-if="abierto" @cerrar="cerrar" />
        </MotionConfig>
    </div>
</template>

<style scoped lang="scss">
.Home{
    display:flex;
    flex-direction:column;
    background:#000;
}
</style>
